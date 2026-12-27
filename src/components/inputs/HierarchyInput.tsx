import {Button, Card, Dialog, Flex, Label, Stack, Text} from '@sanity/ui'
import {useToast} from '@sanity/ui/toast'
import {uuid} from '@sanity/uuid'
import {useCallback, useEffect, useMemo, useState} from 'react'
import type {ArrayFieldProps, ObjectFieldProps} from 'sanity'
import {insert, set, setIfMissing, unset, useClient, usePerspective} from 'sanity'

import {NarrowPaneContext, ReleaseContext, SchemeContext} from '../../context'
import {readFilterOptions} from '../../core/autoTag/fieldOptions'
import {planTermToggle, selectedConceptIds, type TermToggle} from '../../core/fieldValue'
import {
  hierarchyFieldFilter,
  hierarchyFieldKind,
  hierarchyFieldProblem,
  type HierarchyFieldProblem,
} from '../../core/hierarchyField'
import {AUTO_TAG_NARROW_DIALOG_WIDTH} from '../../core/paneLayout'
import {inputTreePerspective, perspectiveOption} from '../../core/perspective'
import {useNarrowPane} from '../../hooks/useNarrowPane'
import {HierarchyIcon} from '../../static/HierarchyIcon'
import type {ConceptSchemeDocument, PickedConcept, Reference} from '../../types'
import {DocumentSearch} from '../autoTag/DocumentSearch'
import {DocumentSearchFooter} from '../autoTag/DocumentSearchFooter'
import {DocumentWatch} from '../autoTag/DocumentWatch'
import {useAutoTagOn} from '../DocumentMatchProvider'
import {LoadingBlock} from '../LoadingBlock'

import {InputHierarchy} from './InputHierarchy'

/** What a resolved `schemeFilter()` or `branchFilter()` gives the input. */
export type HierarchyFilterResult = {
  filter: string
  params: {
    concepts: string[]
    topConcepts?: string[]
    schemeId: string
    branchId?: string
  }
  expanded?: boolean
  browseOnly?: boolean
}

type HierarchyFilter = (options: {
  getClient: () => ReturnType<typeof useClient>
}) => Promise<HierarchyFilterResult>

/** A reference field or an array-of-references field. */
export type HierarchyInputProps = ObjectFieldProps<Reference> | ArrayFieldProps

/**
 * #### Hierarchy Input
 * The one implementation behind `ReferenceHierarchyInput` and
 * `ArrayHierarchyInput`: a field with a "Browse taxonomy tree" button that
 * opens the scheme's hierarchy in a dialog and writes the picked term to the
 * field.
 *
 * The two used to be separate components that were the same code about five
 * times over — filter resolution, scheme lookup, configuration warnings,
 * loading, browse-only preview and dialog. What genuinely differs is the field
 * kind, read from the schema type by `core/hierarchyField`: where the filter
 * lives, what an empty value looks like, and how a pick is written.
 *
 * Internal for now. The public components are thin wrappers that pass their
 * own name for the configuration warnings.
 *
 * @internal
 */
export function HierarchyInput({
  componentName = 'HierarchyInput',
  ...props
}: HierarchyInputProps & {
  /** The component the developer configured, named in configuration warnings. */
  componentName?: string
}) {
  const client = useClient({apiVersion: '2025-02-19'})
  const {schemaType, title, value} = props
  const {onChange, readOnly} = props.inputProps

  const kind = hierarchyFieldKind(schemaType)
  const problem = hierarchyFieldProblem(schemaType)
  const filter = hierarchyFieldFilter<HierarchyFilter>(schemaType)

  const {selectedPerspectiveName} = usePerspective()
  // AutoTag is on in the plugin's options, which mount its holder, and for this field.
  const autoTagged = useAutoTagOn() && Boolean(readFilterOptions(filter)?.autoTag)
  const toast = useToast()

  const [filterValues, setFilterValues] = useState<HierarchyFilterResult | undefined>()
  // The skosConceptScheme document the field filter names: `undefined` while
  // the lookup is out, `null` when it came back empty.
  const [scheme, setScheme] = useState<ConceptSchemeDocument | null | undefined>()
  // The last read of either failed, which is not an answer: `scheme` keeps
  // `null` for a lookup that worked and found nothing.
  const [readFailed, setReadFailed] = useState(false)
  const [retrying, setRetrying] = useState(false)
  // Raised to read again; each effect below watches its own.
  const [filterAttempt, setFilterAttempt] = useState(0)
  const [schemeAttempt, setSchemeAttempt] = useState(0)
  const [open, setOpen] = useState(false)
  // The dialog's own width, once it's open.
  const {paneRef, narrow} = useNarrowPane(AUTO_TAG_NARROW_DIALOG_WIDTH)

  const {schemeId, branchId = null} = filterValues?.params ?? {}
  // The perspective the tree offers terms from, which the scheme lookup has to
  // share: otherwise the field could find a scheme the tree cannot show.
  const treePerspective = inputTreePerspective(selectedPerspectiveName)

  // Resolve the field's filter. Not attempted on a misconfigured field, which
  // renders its warning instead and never needs the values.
  useEffect(() => {
    if (!filter || problem) return undefined
    let cancelled = false
    filter({getClient: () => client})
      .then((resolved) => {
        if (!cancelled) setFilterValues(resolved)
      })
      .catch((error) => {
        console.error('Error fetching filter values: ', error)
        if (cancelled) return
        setReadFailed(true)
        setRetrying(false)
      })
    return () => {
      cancelled = true
    }
  }, [filter, problem, client, filterAttempt])

  // Look up the scheme the resolved filter names, in the tree's perspective.
  // An empty answer is recorded rather than ignored: ignoring it left the field
  // on its spinner forever, and under `published` a scheme still in draft is
  // the ordinary case rather than an edge.
  useEffect(() => {
    if (!schemeId) return undefined
    let cancelled = false
    client
      .fetch(
        '{"displayed": *[_type == "skosConceptScheme" && schemeId == $schemeId][0]}',
        {schemeId},
        {perspective: perspectiveOption(treePerspective)},
      )
      .then((res: {displayed?: ConceptSchemeDocument['displayed'] | null}) => {
        if (cancelled) return
        setScheme(res?.displayed ? (res as ConceptSchemeDocument) : null)
        setReadFailed(false)
        setRetrying(false)
      })
      .catch((err) => {
        console.warn(err)
        if (cancelled) return
        setReadFailed(true)
        setRetrying(false)
      })
    return () => {
      cancelled = true
    }
  }, [client, schemeId, treePerspective, schemeAttempt])

  // Read again whichever of the two is missing. A filter that was read leads
  // on to the scheme lookup by itself.
  const hasFilterValues = Boolean(filterValues)
  const readAgain = useCallback(() => {
    setRetrying(true)
    if (hasFilterValues) setSchemeAttempt((attempt) => attempt + 1)
    else setFilterAttempt((attempt) => attempt + 1)
  }, [hasFilterValues])

  // And without being asked when the browser comes back online: after a
  // failure, or in place of a read still waiting, since a request the network
  // dropped can take minutes to time out.
  const needsRead = !problem && (readFailed || !hasFilterValues || scheme === undefined)
  useEffect(() => {
    if (!needsRead) return undefined
    window.addEventListener('online', readAgain)
    return () => window.removeEventListener('online', readAgain)
  }, [needsRead, readAgain])

  const browseHierarchy = useCallback(() => {
    setOpen(true)
  }, [])

  const handleClose = useCallback(() => {
    setOpen(false)
  }, [])

  // The terms the field holds, which the tree draws as selected.
  const selectedIds = useMemo(() => selectedConceptIds(kind, value), [kind, value])
  const selection = useMemo(() => ({kind, selectedIds}), [kind, selectedIds])

  // Reference fields only: the dialog closes on the click, so these stand in
  // for the tree the editor can no longer see. An array's dialog stays open
  // and its fill is the feedback; toasts there would stack up one per click.
  const fieldName = title ?? props.name
  const announce = useCallback(
    (toggle: TermToggle) => {
      const removed = (label: string | null) =>
        toast.push({
          status: 'success',
          title: label ? `Removed "${label}"` : 'Removed the previous term',
          description: `from ${fieldName}`,
          closable: true,
        })
      const added = (label: string) =>
        toast.push({
          status: 'success',
          title: `Added "${label}"`,
          description: `to ${fieldName}`,
          closable: true,
        })
      if (toggle.action === 'replace') {
        removed(toggle.replacedLabel)
        added(toggle.label)
      } else if (toggle.action === 'remove') {
        removed(toggle.label)
      } else {
        added(toggle.label)
      }
    },
    [toast, fieldName],
  )

  /**
   * #### Term Toggle Action
   * Adds the clicked term to the field, or removes it if the field holds it —
   * on a reference field holding another term, replacing that one. What a
   * click does is decided in the core (`planTermToggle`); this writes it.
   *
   * Through the form's own patch channel rather than the client: the form
   * applies the patch to its local copy at once and creates the draft or
   * release version itself when the document has none, in whichever
   * perspective the editor is working. So the tree redraws, or the dialog
   * closes, on the click instead of waiting on a round trip to the Content
   * Lake. (Studio has no form-level undo; Review Changes' per-field Revert is
   * the way back, and it works off the document's diff however the change was
   * written.)
   *
   * An array item carries its own `_key`: the form does not generate one the
   * way `commit({autoGenerateArrayKeys})` did.
   */
  const handleAction = useCallback(
    (picked: PickedConcept, labels: ReadonlyMap<string, string>) => {
      // The browse button is already off on a read-only field; this keeps the
      // write itself honoring it too.
      if (readOnly) return
      const toggle = planTermToggle({
        kind,
        value,
        picked: {
          id: picked._ref,
          _originalId: picked._originalId,
          label: picked.prefLabel || labels.get(picked._ref) || picked._ref,
        },
        labels,
      })

      if (kind === 'array') {
        // The dialog stays open, so more terms can be added — or taken out.
        onChange(
          toggle.action === 'remove'
            ? toggle.paths.map((path) => unset([path]))
            : [setIfMissing([]), insert([{...toggle.reference, _key: uuid()}], 'after', [-1])],
        )
        return
      }

      onChange(toggle.action === 'remove' ? unset() : set(toggle.reference))
      setOpen(false)
      announce(toggle)
    },
    [kind, value, onChange, readOnly, announce],
  )

  if (problem) {
    // The notice sits with the field it is about, at the gap Studio leaves
    // between an input and its own controls, rather than inset inside it.
    return (
      <Stack gap={2}>
        {props.renderDefault(props)}
        <ConfigurationNotice problem={problem} componentName={componentName} title={title} />
      </Stack>
    )
  }

  if (readFailed) {
    // Studio's own input, on a browse-only field too: with no tree to browse,
    // it's the only way to edit the field. It searches through the same
    // filter, so it can't offer terms from outside it. The stack is the one
    // below, so the input stays mounted when the read succeeds.
    return (
      <Stack gap={2}>
        {props.renderDefault(props)}
        <ReadFailedNotice retrying={retrying} onRetry={readAgain} />
      </Stack>
    )
  }

  if (!filterValues || scheme === undefined) {
    return <LoadingBlock label="Loading input component…" />
  }

  // What AutoTag searches for, where it's on: the form's text is watched while the dialog is
  // closed, and searched from it once it's open.
  const searched =
    autoTagged && scheme?.displayed && schemeId
      ? {scheme: scheme.displayed._id, schemeId, perspective: selectedPerspectiveName}
      : null

  const dialog = (
    // Only where AutoTag is on (D107): its chips and its footer are what a narrow dialog has no
    // room for, and any other field's dialog stays as it was.
    <NarrowPaneContext.Provider value={searched !== null && narrow}>
      <Dialog
        header={title}
        id="concept-select-dialog"
        onClose={handleClose}
        // A picker, so an outside click dismisses it. Choosing a concept is
        // the only thing here, and it has either happened or it has not.
        onClickOutside={handleClose}
        zOffset={900}
        width={1}
        // Outside the part of the dialog that scrolls, so it stays in view under a long tree.
        footer={searched ? <DocumentSearchFooter /> : undefined}
      >
        {/* No padding here: `Dialog` pads its header and not its content,
          and the input tree supplies the same 20px the header has, which
          is also the Tree View pane's.

          The tree directly rather than through `TreeView`, which would
          provide Studio's own perspective. The field decides where its
          terms come from, so it provides that instead; the Tree View's
          move picker renders the same tree under the pane's. */}
        <div ref={paneRef}>
          <SchemeContext.Provider value={scheme}>
            <ReleaseContext.Provider value={treePerspective}>
              <InputHierarchy
                branchId={branchId}
                inputComponent
                selectConcept={handleAction}
                selection={selection}
                expanded={filterValues.expanded}
              />
            </ReleaseContext.Provider>
          </SchemeContext.Provider>
        </div>
      </Dialog>
    </NarrowPaneContext.Provider>
  )

  const isPublished = selectedPerspectiveName === 'published'
  const hasValue = kind === 'array' ? ((value as unknown[] | undefined)?.length ?? 0) > 0 : !!value

  return (
    // 8px between the field and the browse button: the gap Studio's own
    // array input leaves between its list and "Add item", which is what this
    // button stands beside.
    <Stack gap={2}>
      {filterValues.browseOnly && !hasValue
        ? // Studio's own field, with an empty preview where the default input
          // would be: `renderDefault` rather than Studio's `FormField`, which
          // Studio 7 no longer publishes (#216).
          props.renderDefault({
            ...props,
            children: <EmptyField elementProps={props.inputProps.elementProps} />,
          })
        : props.renderDefault(props)}

      {searched ? (
        <DocumentWatch
          {...searched}
          field={props.name}
          terms={selectedIds}
          readOnly={Boolean(readOnly)}
        />
      ) : null}

      {/* No scheme, no tree: the notice says why rather than offering a
          button that would open onto nothing. */}
      {scheme ? (
        <Button
          disabled={isPublished || readOnly}
          icon={HierarchyIcon}
          text="Browse taxonomy tree"
          mode="ghost"
          width="fill"
          onClick={browseHierarchy}
        />
      ) : (
        <MissingSchemeNotice schemeId={schemeId} inRelease={treePerspective !== 'published'} />
      )}

      {open &&
        scheme &&
        (searched ? (
          <DocumentSearch {...searched} field={props.name}>
            {dialog}
          </DocumentSearch>
        ) : (
          dialog
        ))}
    </Stack>
  )
}

/**
 * A browse-only field with nothing chosen yet, in place of its default input.
 *
 * It takes the input's `elementProps`, as the default input would. When a
 * field's error is clicked in the Validation panel, Studio focuses the element
 * they are spread on, and focusing it is what scrolls the field into view; the
 * focus ring is the highlight. `tabIndex={-1}` lets Studio focus it without
 * adding it to the Tab order: the browse button below is the control (#226).
 */
function EmptyField({
  elementProps,
}: {
  elementProps: ObjectFieldProps['inputProps']['elementProps']
}) {
  return (
    <Card {...elementProps} tabIndex={-1} __unstable_focusRing padding={3} radius={2} border>
      <Text muted align="center" size={1}>
        No items
      </Text>
    </Card>
  )
}

/**
 * What a field shows in place of the browse button when its scheme is not in
 * the perspective the tree offers terms from: never published, or — inside a
 * release — neither published nor in that release. The id is shown because
 * the scheme's title is exactly what could not be looked up.
 */
function MissingSchemeNotice({
  schemeId,
  inRelease,
}: {
  schemeId: string | undefined
  inRelease: boolean
}) {
  return (
    <Card padding={3} radius={2} shadow={1} tone="caution">
      <Text size={1}>
        {inRelease ? (
          <>
            No concept scheme in this release or published matches this field's filter (scheme ID{' '}
            <code>{schemeId}</code>).
          </>
        ) : (
          <>
            No published concept scheme matches this field's filter (scheme ID{' '}
            <code>{schemeId}</code>). Its terms can be browsed here once the scheme is published.
          </>
        )}
      </Text>
    </Card>
  )
}

/**
 * What a field shows in place of the browse button when its filter or its
 * scheme couldn't be read, as after a dropped connection. Not
 * `MissingSchemeNotice`, which is for a lookup that worked and found nothing.
 */
function ReadFailedNotice({retrying, onRetry}: {retrying: boolean; onRetry: () => void}) {
  return (
    <Card padding={3} radius={2} shadow={1} tone="caution">
      <Stack gap={3}>
        <Text size={1}>
          The taxonomy for this field couldn't be loaded. Verify your connection and try again.
        </Text>
        <Flex>
          <Button disabled={retrying} text="Try again" mode="ghost" onClick={onRetry} />
        </Flex>
      </Stack>
    </Card>
  )
}

/**
 * What a misconfigured field shows beneath Studio's default input, naming the
 * component the developer configured.
 */
function ConfigurationNotice({
  problem,
  componentName,
  title,
}: {
  problem: HierarchyFieldProblem
  componentName: string
  title: string | undefined
}) {
  return (
    <Card padding={3} radius={2} shadow={1} tone="caution">
      {problem === 'missing-filter' && (
        <Text size={1}>
          The <code>{componentName}()</code> component must be used with an accompanying{' '}
          <code>schemeFilter()</code> or <code>branchFilter()</code>. Please add an appropriate
          filter to the configuration for the {title} field.
        </Text>
      )}
      {problem === 'misconfigured-filter' && (
        <Text size={1}>
          There was a problem loading your filter settings. Please check the{' '}
          <code>schemeFilter()</code> or <code>branchFilter()</code> configuration for the {title}{' '}
          field.
        </Text>
      )}
      {problem === 'multi-schema' && (
        <Stack gap={2}>
          <Label size={2}>Input Component Not Supported for Multi-Schema Arrays</Label>
          <Text size={1}>
            The Sanity Taxonomy Manager Hierarchy Input Component is not designed to support array
            inputs with more than one schema type. Please see the{' '}
            <a href="https://sanitytaxonomymanager.com">Taxonomy Manager docs</a> for more
            information.
          </Text>
        </Stack>
      )}
    </Card>
  )
}
