import Form from 'next/form'

import {viewParams, type View} from '../lib/view.ts'

/** The page and its own parameters, which the controls keep. */
export type Here = {path: string; params?: Record<string, string>}

function Hidden({params}: {params: Record<string, string>}) {
  return Object.entries(params).map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ))
}

/** A form with one button, so it works before any script loads and leaves a link to share. */
function Set({here, view, children}: {here: Here; view: View; children: React.ReactNode}) {
  return (
    <Form action={here.path} scroll={false} prefetch={false}>
      <Hidden params={{...here.params, ...viewParams(view)}} />
      {children}
    </Form>
  )
}

const Switch = ({on, children}: {on: boolean; children: React.ReactNode}) => (
  <button className="switch" type="submit" role="switch" aria-checked={on}>
    <span className="switch-track" aria-hidden="true" />
    {children}
  </button>
)

export const WhySwitch = ({here, view}: {here: Here; view: View}) => (
  <Set here={here} view={{...view, why: !view.why, judge: false, tags: 'reviewed'}}>
    <Switch on={view.why}>Show why</Switch>
  </Set>
)

/** #### Why Bar: what the "why" labels mean, and the judging layer, off until asked for. */
export function WhyBar({
  here,
  view,
  children = (
    <>
      <strong>Yellow says why.</strong> Each label gives the reason a thing is on the page. The
      vocabulary and the page’s data are at the end.
    </>
  ),
}: {
  here: Here
  view: View
  /** What the labels look like and say. */
  children?: React.ReactNode
}) {
  if (!view.why) return null
  return (
    <aside className="why-bar" aria-label="Why view">
      <p>{children}</p>
      <div className="why-controls">
        <Set here={here} view={{...view, judge: !view.judge, tags: 'reviewed'}}>
          <Switch on={view.judge}>Judge the tags</Switch>
        </Set>
        {view.judge && (
          <div className="choice" role="group" aria-label="Tags shown across the site">
            {(['reviewed', 'autotag'] as const).map((tags) => (
              <Set key={tags} here={here} view={{...view, tags}}>
                <button type="submit" aria-pressed={view.tags === tags}>
                  {tags === 'reviewed' ? 'Reviewed tags' : 'AutoTag’s alone'}
                </button>
              </Set>
            ))}
          </div>
        )}
      </div>
      {view.tags === 'autotag' && (
        <p>
          <strong>The whole site is showing AutoTag’s tags alone,</strong> as it first gave them,
          before any review.
        </p>
      )}
    </aside>
  )
}
