import {university} from '../../registry.ts'
import type {DemoManifest} from '../../tools/manifest.ts'

const [{schemeId}] = university.schemes

export const manifest: DemoManifest = {
  package: university,
  taxonomies: [
    {
      file: 'academic-subjects.csv',
      schemeId,
      description: 'Fields of study and research methods, for programs, courses and people.',
      idPrefix: 'uni-concept-',
      matches: 'lcsh',
    },
  ],
  content: [
    {
      folder: 'programs',
      type: 'uniProgram',
      idPrefix: 'uni-program-',
      intent: {primaryField: schemeId, relatedFields: schemeId},
      fields: {
        degree: 'text',
        length: 'text',
        format: 'text',
        courses: {references: 'uni-course-'},
      },
    },
    {
      folder: 'courses',
      type: 'uniCourse',
      idPrefix: 'uni-course-',
      intent: {subjects: schemeId},
      fields: {
        code: 'text',
        credits: 'number',
        level: 'text',
        instructors: {references: 'uni-researcher-'},
      },
    },
    {
      folder: 'researchers',
      type: 'uniResearcher',
      idPrefix: 'uni-researcher-',
      intent: {expertise: schemeId, methods: schemeId},
      fields: {role: 'text', department: 'text'},
    },
  ],
}
