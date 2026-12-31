<!-- markdownlint-disable --><!-- textlint-disable -->

# Changelog

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [7.0.0-beta.1](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.5.3...v7.0.0-beta.1) (2026-12-31)

### ⚠ BREAKING CHANGES

* The semantic term suggestions are removed. `ReferenceHierarchyInput` and
`ArrayHierarchyInput` no longer accept `semanticSearch`, and `TreeView` no longer accepts
`conceptRecs` or `recsError`. Drop those props. Auto Tag, which tags with dataset embeddings on
a calibrated scale, replaces them.

### Features

* add 1. Match to the AutoTag panel, with its tiles and refresh ([409ef84](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/409ef84532569aaaa78c78e7a770b9e2d61bc0a5)), closes [#286](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/286)
* add 2. Tune to the AutoTag panel, with its settings and overview ([fb23437](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/fb23437ff4a20dcdf85fe7d7d8d3b02f9e26e9e1)), closes [#288](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/288)
* add 3. Tag's rows, bars and status icons to the AutoTag panel ([c01537d](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/c01537d785f168fc83071201207aa36eee165517)), closes [#295](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/295)
* add Getting Started and the first run to the AutoTag panel ([5cfa6c3](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/5cfa6c30609edc58d78722b3230875e52cbc7963)), closes [#285](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/285)
* add the autoTag plugin option ([ac10638](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/ac1063814f18779a65669862d0b282b2963ddf52)), closes [#197](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/197)
* add the AutoTag view, and match the Editor's header in every scheme view ([995cf7a](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/995cf7a41f04c0e0e70e8f89b1e34434d0f151a0)), closes [#249](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/249)
* add the scheme run engine and the autoTag search cap ([9b59811](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/9b59811b51a9324ea98e979b5d51cab8f3da8802)), closes [#210](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/210)
* add the Staging Preview to AutoTag's 3. Tag ([86d30ee](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/86d30eed534c89ef8979b11d085ba486fb5066df)), closes [#297](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/297)
* check that Sanity has embedded an edit before refining matches ([8295f60](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/8295f602d786bef3adff24d36b3b069a6614dc09)), closes [#304](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/304)
* clear or open AutoTag's staged release from 3. Tag ([bfaa252](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/bfaa2520d29929a57af47d5585b8228e29d69365)), closes [#300](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/300)
* connect finding and refining matches to the field input ([94b6101](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/94b6101c8f59a4270e0dbd6d46687c78a583c6a8)), closes [#304](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/304)
* explain a pin or a block on its own icon, and keep the rows in line ([202dc98](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/202dc98a562c82f5c023e897c4dadb739af21a86)), closes [#306](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/306)
* explain AutoTag's options where they're set ([4b17eb8](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/4b17eb801abbd635182046b62b11b4b58de6cdc0)), closes [#308](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/308)
* find and refine a document's matches from its tree dialog ([e0ac2b4](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/e0ac2b41195d1adce41a57bd29ced9b57efdc882)), closes [#304](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/304)
* finish AutoTag's panel revision ([e1a202a](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/e1a202af6cefcf35418132446566e0ad4cf53736)), closes [#308](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/308)
* give AutoTag a Configuration panel, and move the first run into Match ([73f85a8](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/73f85a82d878a0f1ee90a3300da14b2059af84fe)), closes [#308](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/308)
* leave pinned and blocked concepts out of a document's searches ([22d81c2](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/22d81c21f1994dccd9af5f4404b31f10bedc7565)), closes [#306](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/306)
* link AutoTag's panel to its docs ([a6fe4dc](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/a6fe4dce206ff3d376f10913718601d3020a5b2e)), closes [#309](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/309)
* list AutoTag's drafts in 3. Tag, to publish or discard ([180fa22](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/180fa222eae701be69c33025eb52fdbec08309b1)), closes [#299](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/299)
* mark a document's matches in its field's tree ([99a1c36](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/99a1c36460d05078fa740baac878c6b8063fdcef)), closes [#304](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/304)
* mark AutoTag's saved records with their format ([6a18ee5](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/6a18ee5b9c4eecba1e2b35ddd8c6d52575e064df)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* mark matches that need review, and explain every match in its tooltip ([6f2a49d](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/6f2a49db4d47e43e529bdff8130e0974f6db3253)), closes [#305](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/305)
* match AutoTag on published concepts only, and say what's left out ([f2612ee](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/f2612ee2171a1308dfe45180cbbf9bfb81e30fab)), closes [#289](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/289)
* match on a concept's label, definition and example, not its scope note ([273acdd](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/273acdde4c46fe719a39899056843fef8f277252)), closes [#315](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/315)
* offer to refresh a document's matches after an edit, or one undone ([88ea2eb](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/88ea2eb5dbd5fee3a3dc56375b6a85078f30a60e)), closes [#304](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/304)
* open and close the AutoTag panels, with details beside the tiles ([3cde54d](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/3cde54df4d11682df6360ac0a2e74e4046ac4b94)), closes [#308](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/308)
* open AutoTag's details above a dialog's foot, and keep their Escape ([d5d1edb](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/d5d1edb6e0adce1b35ee11a47cb6a53e465d0ea1)), closes [#304](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/304)
* pin a tag, or block a match, from its field's tree ([52527e9](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/52527e9a747c30ab32144d90226804295ce2ec3f)), closes [#306](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/306)
* point an unranked match's tooltip to Rank matches ([5fdcd49](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/5fdcd49d2343ae2cb7460fd26e62eb6bb332f035)), closes [#305](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/305)
* rank a document's matches by its best section ([7791d7f](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/7791d7f97025d2bec4f6d61e54fc9e0859459c5f)), closes [#319](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/319)
* rank a document's matches, in the footer's new wording and sizes ([93e9cae](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/93e9caec1a0935951ea48ac01c330b821b583793)), closes [#304](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/304)
* remove the old semantic term suggestions ([ad48f58](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/ad48f58052485319f141c3408c40ff50bf85ad35)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183) [#93](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/93) [#186](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/186)
* say what AutoTag's tiles and rows mean in their details ([350daf7](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/350daf76b91d059c5949fb9e7758e046ddadfe34)), closes [#308](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/308)
* say what stops a document's search, and save its matches again ([cffa330](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/cffa330bb12a569e20c6e0c51eef502073a248c7)), closes [#304](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/304)
* score one document's matches as Strong or Good ([6d68d7e](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/6d68d7ec7d04329f160b8b2d2829bf0bfb08e8cd)), closes [#304](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/304)
* set the Recalibrate label at the size of the buttons beside it ([0286b25](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/0286b25049a580e1c0c51291201ce915619c01ff)), closes [#308](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/308)
* show a document's saved matches in its tree dialog, and search less ([709cd09](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/709cd091cdb76ee6f4bf4568ef5d96d40db5f7c7)), closes [#304](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/304)
* show a recalibration's cost as soon as it's checked, and keep Match's tiles still ([64d7622](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/64d762226d87b6768809aa7a338c379254f6412a)), closes [#312](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/312)
* size the AutoTag panel's buttons as Studio's own ([9cffa15](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/9cffa15f48707b31b00b60c3b1245e21f9a0f43d)), closes [#308](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/308)
* size the document search's buttons as Studio's own ([ec7bff3](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/ec7bff34c11ae7bebf233b2bc444d009e8e06ad0)), closes [#304](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/304)
* stage AutoTag's matches in batches from 3. Tag ([3241791](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/324179102e3ef6b89008a1a6a2e0be4c7fe475d5)), closes [#298](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/298)
* stage AutoTag's matches while a refresh waits ([f948cc3](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/f948cc3fbaf897182a396b6c204eaedcd29e7af9)), closes [#298](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/298)
* suggest checking the connection when a document's search fails ([59c2ed4](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/59c2ed43d5fc89ea66d3e123d749c680c929c3a3)), closes [#304](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/304)
* tell agents to keep a concept's example to what only it has, in AutoTag's prompt ([bcd2522](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/bcd252275d6776083d9b666b59c05d9b406e6cae)), closes [#310](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/310)
* tell agents what a definition and an example each do, in AutoTag's configuration prompt ([fc8ab91](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/fc8ab91a1cf91566af324fbb97eb53d6e66e19b4)), closes [#310](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/310)
* turn Auto Tag on per field, and the readiness check's pure layer ([54be44e](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/54be44eb8939189e97d00955fdfc2b0dd93feda8)), closes [#202](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/202)
* word the match tooltips by how AutoTag ranks each concept ([71b523f](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/71b523f76a5c0a7ad9ade8a331a61280853e60f4)), closes [#305](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/305)
* work out one document's matches, and when AutoTag can refine them ([6b7e53f](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/6b7e53f2ddf99498840ebe566e312ea469001d12)), closes [#304](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/304)

### Bug Fixes

* call what AutoTag spends searches, and write its counts one way ([6ae3cb3](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/6ae3cb3788af0ae8761ea734453430949c7b4863)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* check drafts just before AutoTag discards them, and say what it did ([fcee0af](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/fcee0af50dd8b182ea5882a3a2318600b6e823e8)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* close AutoTag's Staging Preview with Escape ([5bd100f](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/5bd100f88fe8fd18104acc8883d1f1bae9fc8836)), closes [#297](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/297)
* draw every 3. Tag bar to a ten-tag scale, and shrink 2. Tune's info icons ([7d3b1e1](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/7d3b1e1ba47c4503f426215d6640200e47878859)), closes [#295](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/295)
* fit AutoTag's Match and Configuration panels to narrow panes ([4d1a466](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/4d1a466f0175d8aa80ba05c2649bce35af45b2db))
* fit AutoTag's Tag panel and run progress to narrow panes ([a05c526](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/a05c526ef6759002375d851a1855ac97de6bd4a1))
* fit AutoTag's Tune panel to narrow panes ([70449f2](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/70449f20ca9cfcecf133692cf5e3622190298d48))
* fit the AutoTag field's dialog to narrow panes ([f64a44b](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/f64a44b48ad33e5cc3dcdb7e62ac23b03d594e00))
* follow draft edits live in Tagged drafts, and explain Publish's count ([e7e024a](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/e7e024a2ab5377c0f086c8cb7652e38d149df4b7)), closes [#299](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/299)
* hold AutoTag's cost card while a plan is remade, and tighten 2. Tune ([6678f29](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/6678f29a2fef4cec0f6851f5f06179c46986bd6b)), closes [#286](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/286) [#288](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/288)
* keep AutoTag's panel in step with what it's about to do ([358c0fb](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/358c0fbbb2b804f16e923d2920acf6c890a71b7d)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* keep AutoTag's panel quick and clear on large batches ([d020812](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/d020812080f31cf2e2a14ef2d5dfce417f924d09)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* keep Configuration's six icons down to a 450px pane ([f18da25](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/f18da25b7920e4d51a6c2e846e48c9a499bb07eb))
* keep edited drafts in Tagged drafts, and discard only AutoTag's tags ([d955e66](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/d955e6611ecc4028e94bd298af8d1ae11af9b43a)), closes [#299](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/299)
* keep edited drafts' titles in Tagged drafts on coming back to AutoTag ([8bc5537](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/8bc5537e557957f4868bf718a67cb712498d3aac)), closes [#299](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/299)
* keep Preview beside its bar, and preview bars clear of the icon ([12a1b9c](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/12a1b9c8c1abbe40ea2aa6369bbffc593fa62425))
* keep what authors changed since AutoTag planned its tags ([0204a6c](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/0204a6cc86da6432255632eb4d9f6bae09147c4f)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* leave a tagged draft whose published document has changed since ([46e5c86](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/46e5c86595b2a960425bec1c9670250dd458fcdc)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* let a narrower concept replace a grouping tag it sits beneath ([1fb96b2](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/1fb96b20672d388d6da824a49a06f6b2e80ff857)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* measure matches against the published concept, not its draft ([d3b43d4](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/d3b43d4a6db4208f6e77b320c0e078c09aedd42c)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* narrow the tick column of AutoTag's tags-per-document chart ([752ae67](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/752ae67a46c809cdf93e5255c80ef286cb6b9bba)), closes [#288](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/288)
* read AutoTag's embeddings settings again without a Studio reload ([86254a3](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/86254a39233a3bb9a26a1c183e120959629e7731)), closes [#291](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/291)
* recalibrate whenever an AutoTag refresh searches everything ([5825ff7](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/5825ff74e53b0725c2558445690bcbe9c519c17b)), closes [#303](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/303)
* record AutoTag's drafts as they're written, not once they all are ([838481c](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/838481c7c64d6c21dda9e049677b6f2d3b82853f)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* refine AutoTag's Staging Preview after Andy's review ([4b5ae58](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/4b5ae589fbd3ec84f118421eae9104efe20d06f3)), closes [#297](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/297)
* restore drafts discarded in Studio, add Clear, and keep thresholds fresh ([c87e8f5](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/c87e8f51c9506fa62cf1a88bf474b3f664f3d97e)), closes [#299](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/299)
* save ranked matches for documents with quotation marks ([96fbd69](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/96fbd69b5784d11d05bafae14bbde9de060d7717)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* say when unpublished edits go into AutoTag's release, and tidy its buttons ([68c004d](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/68c004d8ac62eebf56d9c2d40af45d6abaf46045)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* say why an AutoTag run failed, and keep it in view ([77982c4](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/77982c48d8d6f1af68e4cc46ee30cd51f88bf0f4)), closes [#287](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/287)
* send AutoTag's requests under url, not the deprecated uri ([7c3c623](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/7c3c6236a1e4b6d959129af879d43ece2c9f0741))
* show a press on AutoTag's staging buttons at once, and count each document ([ce13453](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/ce13453e91f4037eb1fba2e0d083e60d65aed64f)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* show publishing's progress on AutoTag's own button ([8bdd465](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/8bdd46507aa9a7eda295e8a88bbe3b640bf611b3)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* show the whole of AutoTag's longest matches option ([100ba6b](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/100ba6b6bbcd77ae384b6b2110e41226a879d1fd))
* spend no searches on documents and concepts with no text ([af6def2](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/af6def25ee26d01b7a8a6aa62b9c69c65a76968b)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* stop an AutoTag run when the projection leaves out what it tags ([8ec2193](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/8ec2193a8cb79424709cbfed848b2d10a62f7bf3)), closes [#290](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/290)
* stop AutoTag warning of changes a refresh has already matched ([c852a0f](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/c852a0f1cbb2f6ad102552f0f9cad7a4a0d9da64)), closes [#295](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/295)
* tidy Filter and sort's labels, selects and batch sizes ([87bd012](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/87bd0128dec9a214e38f302d5b8206169e45e438)), closes [#298](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/298)
* tighten Filter and sort's rows and space its button ([e7cb916](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/e7cb916e2a37d8fb93cfc3cbfb7d0d83bfbd3d6e)), closes [#298](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/298)
* title the axes of AutoTag's tags-per-document chart ([8b49323](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/8b493231c44d1ad9e8ee58158711c3e8e575aa18)), closes [#288](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/288)
* title the unpublished edits messages in Tagged drafts ([e5b8ead](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/e5b8eadf914d6dbcfc73d9e37b9d7f7e56ee9c28)), closes [#299](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/299)
* widen 3. Tag's bars, align its icons, and stop repeating the summary ([8993f43](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/8993f43fd595ce940fbd7fffef67275276be9c52)), closes [#295](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/295)

### Performance Improvements

* don't redraw AutoTag fields at each keystroke ([f2f9ba2](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/f2f9ba2d9404bf7a9b7429c4d6344c9f52047321)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* open the AutoTag panel on a large collection without freezing ([22ba128](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/22ba1287619fe07c8c52a4132aa2c92a605e1fbc)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)

### Documentation

* add AutoTag Costs and Limits ([4bf2f1a](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/4bf2f1a8ed9af74eae60aac39d983c3306ca09e7)), closes [#309](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/309)
* add AutoTag to the rest of the site ([623339e](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/623339e31625a66a86582f39b9c143848fdc7c3f)), closes [#309](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/309)
* add prompts for planning, preparing and improving a taxonomy with a coding agent ([3354507](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/3354507107988f64bbb692215e4b2b6a0c551aab)), closes [#310](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/310)
* add Setting Up AutoTag ([0ef26a0](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/0ef26a08adff1ba6e5ef2bcf58ab4c799c7e8b3b)), closes [#309](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/309)
* add Tagging with AutoTag ([2e80558](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/2e8055891c33c4d281c6dd64602586c4019c8f8e)), closes [#309](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/309)
* add the new AutoTag pages to the menu, and link to them from the pages around them ([5e1f9dc](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/5e1f9dc0af02e59cc44e6174dd780adc0dccf81c)), closes [#309](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/309)
* explain how to improve AutoTag's results, problem by problem ([6104adc](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/6104adc6af9ba479834af38761f0ea52222fafdd)), closes [#309](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/309)
* help people choose a form of taxonomy, plan its fields, and write and check its concepts ([e75a896](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/e75a8960f467df2f3f25f9e90cd91eb192e7f12c)), closes [#309](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/309)
* revise AutoTag's pages, and add screenshots of the panel and the tree ([8ea7ce8](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/8ea7ce8f9b452237f81bc2bc3ade7d8b67aefdaa))
* revise the AutoTag prompts after trying each one ([9932e47](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/9932e47fdf092d2a731b3386cfce24ffc2b1f25e)), closes [#310](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/310)
* say that a document's unpublished edits go into AutoTag's release ([75e51de](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/75e51ded4d740a9b00c20dfe6855474ccd7f28bd)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)
* say what a concept's definition and example each do for AutoTag ([d9c06ab](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/d9c06ab3c1c88e2bbb78cdca0d4665f0dfeff865))
* say what AutoTag checks before it writes, and what costs nothing ([973407e](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/973407e35b2e230d5643b905e6e4d6c63913eea8)), closes [#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)

## [6.5.3](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.5.2...v6.5.3) (2026-12-27)

### Bug Fixes

* let a taxonomy field be edited when its filter or scheme can't be read ([89943f9](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/89943f922773dbc9d30ffe6ea14d747b7ef2f6aa)), closes [#326](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/326)

## [6.5.2](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.5.1...v6.5.2) (2026-12-19)

### Bug Fixes

* send concept-plan actions under url, not the deprecated uri ([60514e9](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/60514e9b0018ca5ba72f02e7a43691d3fab2ee1a)), closes [#293](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/293)

### Documentation

* update docs and readme to include v7 compatibility ([07135f8](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/07135f8e36a6a6e2791c18076584610c7d27919e))

## [6.5.1](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.5.0...v6.5.1) (2026-12-09)

### Bug Fixes

* share the Studio's @sanity/ui under pnpm ([815f875](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/815f8752978bd478c8991c0fc609ed36046a97ef)), closes [#231](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/231)

## [6.5.0](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.4.5...v6.5.0) (2026-12-09)

### Features

* support Sanity Studio v7 ([b2192b5](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/b2192b5ba4adb1170d908bfa7bd672d10d24d70d)), closes [#216](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/216)

### Bug Fixes

* keep the Tree View up in a scheme with no top concepts ([8654ee8](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/8654ee85c9e68c7b8a57a22189e498fc5a70d4d3)), closes [#228](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/228)
* let the validation panel reach an empty browse-only field ([54f8d58](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/54f8d585a9a24feddccc1f146dc0f26e0f7bafcd)), closes [#226](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/226)
* list every tagged resource, and name each one's type ([ec9eae0](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/ec9eae0e9095bed25565295aaa20bb01d47bb637)), closes [#229](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/229)

## [6.4.5](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.4.4...v6.4.5) (2026-12-05)

### Bug Fixes

* give each new concept and scheme its own identifier ([3412062](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/3412062fc9531f209960622135a0c8e0ba2fd2e5)), closes [#179](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/179) [#181](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/181)

## [6.4.4](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.4.3...v6.4.4) (2026-12-05)

### Bug Fixes

* open new concepts without marking their label as an error ([7179009](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/7179009a1c675ddc3cd425f3786dbded74f8077d)), closes [#179](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/179)

## [6.4.3](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.4.2...v6.4.3) (2026-12-05)

### Bug Fixes

* keep Stats counts and Tree View markers working past 322 concepts ([ed8df9c](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/ed8df9c2fb581e0f3a99e5dc664952e309cfd035)), closes [#176](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/176)

### Documentation

* record the listener URL limit and its fix in ADRs 0006 and 0008 ([4f85326](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/4f85326a87a27bfa91a9e7230358cd1806b4f093)), closes [#176](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/176)

## [6.4.2](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.4.1...v6.4.2) (2026-12-04)

### Bug Fixes

* mark release versions on Tree View rows, and list every version in the tooltip ([f88703a](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/f88703ac019527ce9c5b3c5ceb76322fac67f0dd)), closes [#173](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/173)
* write edits made in a release to that release, not to drafts ([9619b4b](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/9619b4b3503d45f514dbefe08b07438f39ecf7ee)), closes [#173](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/173)

### Documentation

* give the docs site the revised hierarchy icon ([73b598b](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/73b598b9c092993ef164f31f8d863425837ef442))
* record the release pass in ADR 0008 ([03c12e7](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/03c12e770850632d6a2e3d4150e752ea12e0e057)), closes [#173](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/173)

## [6.4.1](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.4.0...v6.4.1) (2026-12-04)

### Bug Fixes

* give the Tree View's add buttons Studio's default tone ([2092a52](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/2092a52df643c773630ed29d9c50786b29b95b2a)), closes [#168](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/168)
* replace the hierarchy icon with the revised design ([1fe4e31](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/1fe4e31521923eb3ee7bae4879ebcb7cd70d7a78)), closes [#169](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/169)

### Documentation

* add an llms.txt index and a noscript fallback ([0346c64](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/0346c64e2ce0be96e3054ba0c9cf66c637aa9694))
* fix the documentation preview command in the contributing guide ([712127b](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/712127beaa104a558031410da50a7a17bbbd625b))

## [6.4.0](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.3.2...v6.4.0) (2026-12-04)

### Features

* show and toggle a field's terms in the hierarchy input ([304bd35](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/304bd359ca87d8046205b6c3f835e60533e0266c)), closes [#161](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/161) [#162](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/162) [#163](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/163)

### Documentation

* add a cover page, and let Introduction stop doing two jobs ([1bf92e3](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/1bf92e351e24f4c208a489f9054179b9d0035924)), closes [#154](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/154)
* add an edit-page link, and settle the note callout's colour ([739df03](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/739df03651580610616b86811deaf111026d672d)), closes [#157](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/157)
* add copy-to-clipboard and shell highlighting to the site ([93f865c](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/93f865cd69c0a1fb9aec127483fd369432d25739))
* app title styling ([1c7afe6](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/1c7afe6d804d896341df3884d79642a5ef6b8388))
* complete the share metadata and tidy the site config ([2674856](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/26748560c3e30476f48b8e8b1c88845bbeb1b262))
* correct file extension ([9d6020d](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/9d6020da94c170e4846916ed223008c08aed225e))
* correct file name ([cd8fc18](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/cd8fc18979ed58c05ed7e1e11661dd64e9b88f69))
* document the `ident` wrapper and correct the identifier charset ([85a80d9](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/85a80d9365241ec9dc59ad64414e3765970bd643)), closes [#143](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/143)
* ensure octocat is dark on cover ([edd0bdf](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/edd0bdfce3032cd7aa27e5bd9eeb78b2263899b6))
* finish the copy pass and rename the workflow pages ([b69692e](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/b69692ef8b24db0ddaa91b00e469ceda36ba02d8))
* frame the options as a reference, keyed by the names you type ([2083819](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/2083819d3e1b69c8e0099b1c93890efd8c547c67)), closes [#152](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/152)
* give the cover a dark panel and the project's own mark ([a48ac92](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/a48ac92cdc0b18070c729d28f96adb9855c7fd61)), closes [#154](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/154)
* lightly restructure pages ([9324e88](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/9324e88d3ee6fff986b208ac3286b72131110430))
* note Studio compatibility on install, and give the site real metadata ([f8f8e31](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/f8f8e31665a52e3258220c7bba15e8b612ed829b)), closes [#145](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/145)
* pin the site's CDN scripts, and give it a changelog page ([a999429](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/a99942930230d9e0908888c554988c9b28f74ce8)), closes [#150](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/150)
* record that the changelog's title block is config, not content ([a7fe2f0](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/a7fe2f0c5e94d1e8121c339af59bd8ba1abf8166)), closes [#150](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/150)
* record where `Closes #N` belongs, and how fixes are packaged ([3a8f904](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/3a8f9047dbe27efab4b7d448082ef97b6620ea88))
* refresh images — remove browser tab and address bar ([8c9bbe7](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/8c9bbe76dc4780336baed96a9c3792aa14de585a))
* refresh images — remove browser tab and nav bar ([bde51fe](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/bde51feed05df9537d8c621f5ed3d61ad277212f))
* rewrite the contributing guide's development setup ([c4dd498](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/c4dd498bfeeecdf859c095258dba839cffaf55e8)), closes [#152](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/152)
* split the site into sections with a grouped sidebar ([daa0c7d](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/daa0c7d9ef8317e880b7dcbe0b7bdef75548f3a7)), closes [#152](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/152)
* style updates, add stats view ([c1d08b8](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/c1d08b85986407de79087ba42d9c458343e872cf))
* update plugin images and documentation link ([cb12b72](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/cb12b72afde3baaefda94346a390e918525134f0))

## [6.3.2](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.3.1...v6.3.2) (2026-11-29)

### Bug Fixes

* collapse the hierarchy views in a narrow pane ([f2c61c6](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/f2c61c69c5607dffeb430b6aac8d61032146f29f)), closes [#140](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/140)
* keep one vertical rhythm between hierarchy rows ([b39ae09](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/b39ae09742483851b70e8a4a2b852546bddafe3b)), closes [#139](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/139)
* size a hierarchy row's left edge from its level, not its kind ([e3e577b](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/e3e577b6507ad9fadce6cfb1f2e0e818907ccb7f)), closes [#137](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/137)

## [6.3.1](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.3.0...v6.3.1) (2026-11-25)

### Bug Fixes

* drop deleted concepts from the scheme tree ([f785dca](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/f785dcad7953142ddd6c69fec8334d792a8c7900)), closes [#136](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/136)

## [6.3.0](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.2.0...v6.3.0) (2026-11-12)

### Features

* add a governance "Stats" view to concept schemes ([af2052e](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/af2052ec5636baf863509ac18af773c6186b8304))

## [6.2.0](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.1.0...v6.2.0) (2026-11-02)

### Features

* add a row menu with a Move to… command ([f37bd84](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/f37bd8496b0be1727bd56e813a11fa2be263343e)), closes [#115](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/115)
* add existing concepts to a scheme, as children and at the root ([02945d1](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/02945d1b60dcc74aaaf185dec8b52dd71da9bbf9)), closes [#123](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/123)
* add the pure core for concept moves ([cf33818](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/cf33818d1ab22885a4b08f6be6a4be56ebe22c89)), closes [#113](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/113)
* drag a concept onto another to re-parent it ([8d4e7ac](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/8d4e7ac80c3d1f63b8e4813e9c72fdfb82b9b2f2)), closes [#117](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/117)
* execute concept moves through the data port ([ad69c19](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/ad69c1980cb6a7f722235c8e5ade988884ee5f9f)), closes [#114](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/114)
* let orphans be moved back into the hierarchy ([b78096b](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/b78096b23e97da04819b5542d9b313418bcb4deb)), closes [#116](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/116)
* mark Tree View rows with their publication status ([1df2668](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/1df26684b530aebeddb54e4ba713c97e2c399df9)), closes [#120](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/120)
* plan a concept's move across the top-concept boundary ([19340f4](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/19340f495efe04e9647c1fe7f75ab4281c4d9371)), closes [#121](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/121)
* plan the insertion of existing concepts into a scheme ([80387bb](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/80387bbff6f8ddf1b2b4e788dbdf5484c652dace)), closes [#123](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/123)
* promote an orphan to a top concept, and demote a top concept ([7e8338f](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/7e8338f8980fa16f15f641dc9b38db1c55a53342)), closes [#121](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/121)
* restructure a taxonomy inside a Content Release ([212e82b](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/212e82b24c7593afe53a653b104ffa4326cecf91)), closes [#125](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/125)
* watch which concepts in a scheme are published ([824ac49](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/824ac49441b8a34aedd61cedefabb3f233910324)), closes [#120](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/120)

### Bug Fixes

* dismiss the plugin's dialogs on an outside click ([cf6293c](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/cf6293c56b794cf9285920b06bb51af6087dbd69)), closes [#124](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/124)
* keep rows draggable after the Move to… dialog has been opened ([700329a](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/700329abf0ad20ec11af9534eed656ffc3b0fcb6)), closes [#126](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/126)
* keep the tree listener alive across renders ([a66a781](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/a66a781f7cd992902114d2ad7206353b5700e01f)), closes [#122](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/122)
* search the picker's own perspective, not always drafts ([2670b39](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/2670b39677240da74399cf3e2ad04f5ea8871c7f)), closes [#128](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/128)
* seed release versions from published, not from the open draft ([77c0522](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/77c0522ebb37209d96d4f6a9e779729f2f01af51)), closes [#125](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/125)

## [6.1.0](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.0.2...v6.1.0) (2026-10-29)

### Features

* highlight the concept open in the adjacent pane ([ad67308](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/ad67308a4d01ae9a14bed1209919e31421b96d81)), closes [#110](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/110)

## [6.0.2](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.0.1...v6.0.2) (2026-10-21)

### Bug Fixes

* upgrade nanoid to 6 ([4c35a93](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/4c35a930b79ed187b895d873c0c7080c84dd8c8b)), closes [#104](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/104)

## [6.0.1](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v6.0.0...v6.0.1) (2026-10-20)

### Bug Fixes

* drop unused runtime dependencies and the postcss build branch ([89018b1](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/89018b154d97f609f9b31b5720664ec91bb04309)), closes [#99](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/99)

## [6.0.0](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v5.0.0...v6.0.0) (2026-09-17)

### ⚠ BREAKING CHANGES

* Sanity Studio v5 is no longer supported. The `sanity` peer range moves from
`^5 || ^6` to `^6.9.2`, and `@sanity/ui` from `^3` to `^4`. `@sanity/ui` v4 only exists in Studio
6.9.2 and later, and `sanity@5.31.2` pins `@sanity/ui@^3.2.0`, so one source tree cannot serve
both. Peers also tighten to `react`/`react-dom` `^19.2` and `styled-components` `^6.1`, and
`engines.node` rises from `>=20` to `>=22.12`. Studio v5 users should stay on plugin `5.x`.

### Features

* upgrade to @sanity/ui v4 and require Sanity Studio ^6.9.2 ([8a332f4](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/8a332f444b32a1e26fe29505d426c6643c0593f9)), closes [#94](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/94)

## [5.0.0](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.7.2...v5.0.0) (2026-07-23)

### ⚠ BREAKING CHANGES

* the package is ESM-only (no CommonJS require) and ships from
dist/ instead of lib/. The Sanity v1/v2 incompatibility shim is removed.
* react and react-dom peers are now ^19 (drops the >=18 range).
* @sanity/ui (^3) and styled-components (^5.2 || ^6) are now peer
dependencies the host studio must provide, and the sanity peer range is ^5 || ^6
(drops sanity 4).
* the input prop `embeddingsIndex` is renamed `semanticSearch`
and drops the obsolete `indexName` (embeddings are dataset-level now); config
type EmbeddingsIndexConfig -> SemanticSearchConfig and result type
EmbeddingsResult -> ConceptRecommendation {conceptId, score}.

### Features

* add taxonomy data port with studio adapter and in-memory fake ([d790a2a](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/d790a2a70e6bb26879784403c8c25436c3f179e1))
* add the pure core for semantic recommendations ([0743aa9](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/0743aa96be9c623c815f50e12e44e66a926bcd35))
* run semantic recommendations through text::semanticSimilarity ([73a55fb](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/73a55fb340ed839188a1d08aa57c651004429acb))
* scope semantic recommendations to the field's scheme ([e496c5d](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/e496c5d96ce309b1ffad24141c7916ef2b196648))
* support Sanity Studio v6 ([cd9c346](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/cd9c346cf3465845e94d6afb351cf3319d05fc44))

### Bug Fixes

* give the add and remove concept actions distinct aria-labels ([19b5166](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/19b516619df0a70837ef33186a183b1ee3197901))
* pass field path to FormField for sanity 5 compatibility ([2b9f17b](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/2b9f17b6f6587e84e9f699b32024edefeb665ea5))
* show a "recommended" badge instead of a raw similarity score ([4337136](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/43371369d936c46a05c82fb36156df848b88d2ae))
* simplify concept and scheme descriptions ([b66f7f7](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/b66f7f7c92171913fff269a08d6c023e1c68d41f))
* update the hierarchy tree instantly when a concept is removed ([91c1854](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/91c185444a3aec6e0c955de9b3f8005a3aad33c5))

### Build System

* require @sanity/ui v3 and sanity ^5 || ^6 as peers ([cc5ca9a](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/cc5ca9a19aedb5e433a1a92f7260c6967388a931))
* ship an ESM-only dist and drop the Studio v1/v2 shim ([41e4695](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/41e46959e72b883621486e3c5693d96ae4e25adb))

## [4.7.2](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.7.1...v4.7.2) (2026-05-08)


### Bug Fixes

* highlight browseOnly fields when validation error is clicked ([31ddc2c](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/31ddc2ccec499231b7ebc18ecd561bb80e99f5f5))
* wrap browseOnly empty-state in FormField so validation panel can scroll to field ([2ac0788](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/2ac07881ea79b003e143f8fc403225d97b89c15d))

## [4.7.1](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.7.0...v4.7.1) (2026-02-23)


### Bug Fixes

* improve inline documentation to Array and Reference hierarchy inputs to include embeddings index parameter details and examples. ([9c8e61d](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/9c8e61d65793074aefc3b089c2aee2794f1f72ef))

## [4.7.0](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.6.0...v4.7.0) (2026-02-21)

### Features

- add AI assisted hierarchy input recommendations ([fc5dc1c](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/fc5dc1c56ee7f7f47d58ab23e3548e92bf0d11f3))

## [4.6.0](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.5.0...v4.6.0) (2026-02-14)

### Features

- add identifier options to skosConcept ([1e32e22](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/1e32e22851906a87a88180801ef0cb41ff1f669a))
- add identifier options to skosConceptScheme ([8cd373b](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/8cd373b668c4a6074d5573deb6a1c23a8050aeeb))

### Bug Fixes

- check for schemeIs in schemeId field ([1146f90](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/1146f909640e09b58396fa9f8bf95b1a83ba56c7))

## [4.5.0](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.4.3...v4.5.0) (2026-02-05)

### Features

- add "browse only" option to Reference Input that disables the free text search input and forces use of the "Browse Tree" option. ([db665f9](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/db665f936bff472bd643373ef3c34e8a4bca66a5))
- add browse only option for array hierarchy input ([7e13f22](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/7e13f2235ebde713b119eb713db537721d2051aa))

## [4.4.3](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.4.2...v4.4.3) (2025-12-16)

### Bug Fixes

- update react, react-dom, and Sanity peer deps ([891919a](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/891919a4f4314dd70f4c9e4e8b14fceac11bba98))

## [4.4.2](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.4.1...v4.4.2) (2025-12-07)

### Bug Fixes

- align repo and npm release versions ([b89db1a](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/b89db1a098df805969eb2ca810a605e100d80578))

## [4.4.1](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.4.1...v4.4.1) (2025-12-07)

### Miscellaneous Chores

- adjust first release-please baseline ([9577f82](https://github.com/andybywire/sanity-plugin-taxonomy-manager/commit/9577f8261f68a7c646455ac323bdf483d3cd6c95))

## [4.4.1](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.4.0...v4.4.1) (2025-12-07)

### Chore

- correct baseline release to 4.4.1

## [4.4.0](https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/sanity-plugin-taxonomy-manager-v4.3.1...sanity-plugin-taxonomy-manager-v4.4.0) (2025-12-06)

### Docs

- update docs to include details on configuring hierarchy view options and importing terms from a spreadsheet
- update docs to include recent demo and tutorial videos

## [4.3.1] - 2025-11-17

### Chore

- Simplify CSS to mollify manifest extraction

## [4.3.0] - 2025-11-17

### Feature

- Set hierarchy trees in input components to closed by default
- Add an option to input components to set hierarchy trees to "open" on a per-field basis
- No longer display the top-level "branch filter" term in input component hierarchies

### Chore

- Improve scheme and branch filter inline documentation

## [4.2.2] - 2025-11-16

### Fix

- Correct overzealous orphan tagging

## [4.2.1] - 2025-11-16

### Fix

- Catch missing children on deleted concepts to prevent crash

### Chore

- Remove no-longer used helpers and imports

## [4.2.0] - 2025-11-15

### Feature

- Improve usability with clearer select interactions, tooltips, and information dialogues
- Align styling more closely with Sanity UI patterns using more Sanity native components

### Chores

- Modularize repeated components for better maintainability and iteration
- Remove all instances of styled components (library still in to support the build - there appear to be a dependency that needs it)

## [4.1.0] - 2025-11-08

### Feature

- Add Concept Use view to SKOS Concept document to show the number of resources tagged with a particular concept and list links to tagged documents

## [4.0.4] - 2025-11-01

### Feature

- Add truncation and native tooltip to conceptScheme treeView for very long prefLabels to prevent wrapping and misalignment

## [4.0.3] - 2025-10-21

### Feature

- Add truncation and native tooltip for very long prefLabels to prevent wrapping and misalignment

### Chore

- Improve child concept types

## [4.0.2] - 2025-09-26

### Chore

- Improve React 19 peer dependency declarations

## [4.0.1] - 2025-09-25

### Fix

- Correct React 19 peer dependency typo

## [4.0.0] - 2025-09-16

### Chore

- Require Node.js 20 instead of Node.js 18, in keeping with Sanity Studio requirements (hence the major version step)
- Upgrade to React 19, with 18 still allowed as a peer dependency

## [3.4.0] - 2025-08-01

### Feature

- Add full support for Content Releases for taxonomies and hierarchy input components
- Improve child concept tooltips
- Improve No Concepts messaging and display logic
- Correct ARIA labels

### Chore

- Update listening query to be more efficient & responsive
- Add usePerspective() hook to streamline TreeView & Hierarchy
- Remove deprecated "edit" controls
- Update lint settings
- Tidy and restructure repo
- Improve typing

### Fix

- Remove "New Scheme" guide from hierarchy input component

## [3.3.3] - 2025-06-10

### Fix

- update `prefLabel` query to use raw perspective

## [3.3.2] - 2025-06-10

### Fix

- update `prefLabel` validation to support Releases for taxonomy schemes

## [3.3.1] - 2025-05-29

### Fix

- fix slow branch query by grouping broader lookups (thanks @smundro!)

## [3.3.0] - 2025-04-08

### Fix

- fix a bug in filter resolution that was preventing the execution of field-level copy and paste actions

### Feature

- simplify filter helper configurations
- improve Studio configuration messaging

### Chore

- improve error checking

### Docs

- update filter helper and input component documentation
- add input component structure documentation (Mermaid)
- improve inline (ts.doc) documentation
- add ts.doc configuration examples

## [3.2.9] - 2025-03-13

### Fix

- Add dark mode support for hierarchy input component

## [3.2.8] - 2025-03-11

### Fix

- Fix concept link and button usability in dark mode.
- Correct History Note description type (skosConcept)

## [3.2.7] - 2025-02-12

### Fix

- Fix `.length` detection bug that was causing the ArrayHierarachicalInput component to crash with flat schemes

## [3.2.6] - 2024-12-07

### Fix

- Typo in Concept Scheme description

## [3.2.5] - 2024-11-02

### Fix

- Fix term double-entry in tree view when there are unsaved edits

## [3.2.4] - 2024-09-30

### Added

- Hierarchical input component for array fields
- Array input component documentation

### Fix

- Documentation formatting bug

## [3.2.3] - 2024-09-27

### Added

- Add "done" control to close scheme concept editing controls

### Fix

- Debug new scheme creation guides
- Fix concept editing controls icon hover color

### Chore

- Update packages

## [3.2.2] - 2024-09-18

### Chore

- Remove concept management controls boolean (not needed since v.2)
- Add custom input component to prevent current users from encountering a schema error

## [3.2.1] - 2024-09-15

### Chore

- Modularize & deduplicate hierarchy input components
- Improve inline comments & TSDoc
- Modularize, organize & tighten code

## [3.2.0] - 2024-08-29

### Added

- Support for custom fields for SKOS Concepts
- Support for custom fields for SKOS Concept Schemes
- Documentation for adding custom fields

## [3.1.5] - 2024-08-24

### Chore

- Update deskTool to structureTool

## [3.1.4] - 2024-08-24

### Chore

- Update packages & dependencies

## [3.1.3] - 2024-03-15

### Chore

- Upgrade `styled-components`

## [3.1.2] - 2024-03-15

### Fixed

- Add missing peer dependencies, remove unused packages

## [3.1.1] - 2023-12-03

### Added

- Add hierarchy input component use instructions to documentation

### Changed

- Optimized tree view query for speed

## [3.1.0] - 2023-11-05

### Added

- Add Hierarchy Input Component support for reference fields using schemeInput() and branchInput() filter helpers

### Changed

- Tree View edit controls are no longer activated via the Concept Management Controls boolean; these now rely on state. (Boolean to be removed in a future iteration)

### Fixed

- Removed "live edit" behavior: changes made to concept schemes from the Tree View now create draft documents
- Remove unnecessary circular dependencies

## [3.1.0-beta.2] - 2023-10-03

### Added

- Add informational Top Concept element to Hierarchy Input component

## [3.1.0-beta.0] - 2023-10-02

### Added

- Beta release of hierarchical reference input component picker

## [3.0.2] - 2023-09-13

### Changed

- Improve TS Doc descriptions for branch & scheme filters

## [3.0.1] - 2023-06-29

### Fixed

- Update homepage URL for NPM README

## [3.0.0] - 2023-06-28

### Added

- Standalone tool pane in Sanity Studio
- Additional taxonomy building instructions to Docs
- Contributing section to Docs
- Documentation for upgrade paths for schemas still using v1.0 configurations

### Removed

- Support for some `baseUri` and `skosConceptScheme` fields created with v1.0 schema

## [2.3.1] - 2023-06-25

### Added

- Document upgrade notice for schemas still using v1.0 configuration

## [2.3.0] - 2023-06-12

### Added

- Collapse / expand functionality to tree view
- Keyboard and screen reader support for collapse/expand, editing actions, and detail links
- Clarify types and parameters for plugin and helpers
- Add standalone documentation site
- Add progressive disclosure to description fields and improve SKOS Concept field descriptions

## [2.2.2] - 2023-06-06

### Added

- Specification of Base URI in plugin configuration in sanity.config
- Concept ID generator (for concepts and schemes using previous versions)
- Reference filter helpers

## [2.2.1] - 2023-06-01

### Added

- Add informational dialogues to taxonomy terms when definition, example, or scope note content
  is available.

## [2.2.0] - 2023-05-29

### Added

- Concept links to hierarchy view
- "Add top concept" and "add concept" functionality to hierarchy view
- Description to Tree View pane
- "Add Child Concept" functionality to concepts in hierarchy view
- "Remove Concept" functionality to concepts in hierarchy view
- Title and description guidance and functionality in hierarchy view

## [2.1.0][] - 2023-05-10

### Added

- Base URI field to skosConceptScheme
- Add History, Editorial, and Change Notes
- Add detailed descriptions and examples for Note fields

### Changed

- Improved Base URI field description content and formatting

## [2.0.6] - 2023-05-04

### Added

- Add Tree View validation of 5 level hierarchy limit
- Add icons and messaging for schema concepts over 5 levels deep
- Add "getting started" messaging for new Concept Schemes
- Add "keeping going" messaging for Concept Schemes with no concepts yet assigned.

## [2.0.5] - 2023-05-01

### Fixed

- Bug in hierarchy tree that caused it to be rendered twice.
- Issue with style forced the use of inline styles (converted to Styled Components)

### Changed

- Modularized hierarchy tree components

## [2.0.4] - 2023-03-19

### Added

- Add detail for Preferred Label and Base IRI usage to README.

## [2.0.3] - 2023-02-04

### Added

- Revise Concept preview subtitle to show immediate broader term(s) only.

## [2.0.2] - 2023-01-29

### Added

- Support for single level concept schemes with no designated topConcept: Handle absence of topConcepts and omit 'orphan' label when no topConcept is present
- Data specific Types for components & schema definitions

## [2.0.1] - 2023-01-21

### Fixed

- Improved taxonomy tree effect to eliminate extra delay in fetching from the content lake.

## [2.0.0] - 2023-01-16

### ⚠ BREAKING CHANGES

- This version no longer works in Sanity Studio V2

### Added

- Initial Sanity Studio V3 release

## [2.0.0-beta.0] - 2023-01-16

### Added

- Beta Sanity Studio V3 release

## [1.0.5] - 2022-11-23

### Fixed

- README link that was not behaving as intended across applications.

## [1.0.4] - 2022-10-20

### Fixed

- Taxonomy Tree CSS was spilling over into description fields for the studio. Added unique classes to keep plugin styling from being too enterprising.

## [1.0.3] - 2022-09-29

### Fixed

- Concept Scheme Tree View bug that caused by missing parent document value on first render.

### Changed

- Improved taxonomy scheme field descriptions.

## [1.0.2] - 2022-09-28

### Fixed

- Fixed bug introduced by Sanity Studio update 2.33.0 that made `parent` unavailable to custom components directly.

### Changed

- Made concept scheme assignment `async` to improve consistency of Concept Scheme Tree View rendering.

## [1.0.1] - 2022-06-12

### Added

- Add "Concept Scheme Tree View" custom component to Taxonomy Schemes view. List shows hierarchy, Top Concepts, orphans, and polyhierarchial concepts.

## [1.0.0] - 2022-04-01

### Added

- Move "Settings" data into `config.json`, update initial value fields/functions, and remove "Taxonomy Settings" document scheme
- Validate [PrefLabel uniqueness](https://www.w3.org/TR/skos-primer/#secpref) across concept collection
- Validate [Related Concept and Transitive Broader disjunction](https://www.w3.org/TR/skos-reference/#L2422)

## [0.2.0] - 2022-03-22

### Added

- Move "Settings" data into `config.json`, update initial value fields/functions, and remove "Taxonomy Settings" document scheme

## [0.1.0] - 2022-03-17

### Added

- Tag initial development release
- Update README with installation, basic use instructions, and development warning
- Add changelog
- Migrate SKOS Taxonomy Management schemas from local development branch to (this) plugin repository

[unreleased]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.3.1...HEAD
[4.3.1]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.3.0...v4.3.1
[4.3.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.2.2...v4.3.0
[4.2.2]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.2.1...v4.2.2
[4.2.1]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.2.0...v4.2.1
[4.2.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.1.4...v4.2.0
[4.1.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.0.4...v4.1.0
[4.0.4]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.0.3...v4.0.4
[4.0.3]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.0.2...v4.0.3
[4.0.2]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.0.1...v4.0.2
[4.0.1]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v4.0.0...v4.0.1
[4.0.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.4.3...v4.0.0
[3.4.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.3.3...v3.4.0
[3.3.2]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.3.2...v3.3.3
[3.3.2]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.3.1...v3.3.2
[3.3.1]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.3.0...v3.3.1
[3.3.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.2.9...v3.3.0
[3.2.9]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.2.8...v3.2.9
[3.2.8]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.2.7...v3.2.8
[3.2.7]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.2.6...v3.2.7
[3.2.6]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.2.5...v3.2.6
[3.2.5]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.2.4...v3.2.5
[3.2.4]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.2.3...v3.2.4
[3.2.3]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.2.2...v3.2.3
[3.2.2]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.2.1...v3.2.2
[3.2.1]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.2.0...v3.2.1
[3.2.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.1.5...v3.2.0
[3.1.5]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.1.4...v3.1.5
[3.1.4]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.1.3...v3.1.4
[3.1.3]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.1.2...v3.1.3
[3.1.2]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.1.1...v3.1.2
[3.1.1]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.1.0...v3.1.1
[3.1.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.1.0-beta.2...v3.1.0
[3.1.0-beta.1]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.1.0-beta.0...v3.1.0-beta.2
[3.1.0-beta.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.0.2...v3.1.0-beta.0
[3.0.2]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.0.1...v3.0.2
[3.0.1]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v3.0.0...v3.0.1
[3.0.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v2.3.1...v3.0.0
[2.3.1]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v2.3.0...v2.3.1
[2.3.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v2.2.2...v2.3.0
[2.2.2]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v2.2.1...v2.2.2
[2.2.1]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v2.2.0...v2.2.1
[2.2.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v2.0.6...v2.1.0
[2.0.6]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v2.0.5...v2.0.6
[2.0.5]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v2.0.4...v2.0.5
[2.0.4]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v2.0.3...v2.0.4
[2.0.3]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v2.0.2...v2.0.3
[2.0.2]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v2.0.1...v2.0.2
[2.0.1]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/2.0.0-beta.0...v2.0.0
[2.0.0-beta.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v1.0.5...v2.0.0-beta.0
[1.0.5]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v1.0.4...v1.0.5
[1.0.4]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v1.0.3...v1.0.4
[1.0.3]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v0.2.0...v1.0.0
[0.2.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/andybywire/sanity-plugin-taxonomy-manager/releases/tag/v0.1.0
