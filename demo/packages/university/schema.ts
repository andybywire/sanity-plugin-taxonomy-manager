import {defineField, defineType} from 'sanity'

import {contentReferences, pageFields, stringField, tagField, tagsField} from '../../fields'
import {branches, university} from '../../registry'

const [{schemeId}] = university.schemes

const program = defineType({
  name: 'uniProgram',
  title: 'Program',
  type: 'document',
  fields: [
    ...pageFields(
      tagField({name: 'primaryField', title: 'Primary Field', schemeId}),
      tagsField({name: 'relatedFields', title: 'Related Fields', schemeId, max: 3}),
    ),
    stringField('degree', 'Degree'),
    stringField('length', 'Length'),
    defineField({
      name: 'format',
      title: 'Format',
      type: 'string',
      options: {list: ['On campus', 'Online', 'Hybrid']},
    }),
    contentReferences('courses', 'Courses', 'uniCourse'),
  ],
  preview: {select: {title: 'title', subtitle: 'degree'}},
})

const course = defineType({
  name: 'uniCourse',
  title: 'Course',
  type: 'document',
  fields: [
    ...pageFields(tagsField({name: 'subjects', title: 'Subjects', schemeId, max: 3})),
    stringField('code', 'Course Code'),
    defineField({name: 'credits', title: 'Credits', type: 'number'}),
    defineField({
      name: 'level',
      title: 'Level',
      type: 'string',
      options: {list: ['Introductory', 'Intermediate', 'Advanced', 'Graduate']},
    }),
    contentReferences('instructors', 'Instructors', 'uniResearcher'),
  ],
  preview: {select: {title: 'title', subtitle: 'code'}},
})

/** `title` is the person's name, so every embedded type's text has the same field names. */
const researcher = defineType({
  name: 'uniResearcher',
  title: 'Researcher',
  type: 'document',
  fields: [
    ...pageFields(
      tagsField({name: 'expertise', title: 'Expertise', schemeId, max: 5}),
      tagsField({
        name: 'methods',
        title: 'Methods',
        schemeId,
        branchId: branches.uniMethods,
        max: 4,
      }),
    ),
    stringField('role', 'Role'),
    stringField('department', 'Department'),
  ],
  preview: {select: {title: 'title', subtitle: 'role'}},
})

export const universityTypes = [program, course, researcher]
