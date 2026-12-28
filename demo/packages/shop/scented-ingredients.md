# The scented ingredients the shop uses

For the shop site's "No added scent" switch. Read from all 100 products' `ingredientList` values on 2026-12-28.

**The rule:** an ingredient counts when it's an essential oil or a peel or bark oil, or an extract or powder of an
aromatic plant whose scent or flavor is part of why it's there. When it was close, it counted: showing a scented
product under "No added scent" is a worse mistake than leaving out a plain one.

**To check a product:** leave out the tools and Soap Ends Sampler, named below. Split its `ingredientList` at commas,
trim, and compare each part, ignoring case, with the names in the first table. One match means it has added scent.
Compare whole parts: "coconut oil" and "rosemary leaf extract" must not match.

## Counts as scent

| Ingredient, as it's spelled | Products |
|---|---|
| `lavender essential oil` | Calendula Hand Butter, Shea Cream Bar, Whipped Shea Body Butter |
| `bergamot essential oil` | Baking Soda Deodorant Stick |
| `cedarwood essential oil` | Beard and Ends Oil, Creekstone Charcoal Bar, Keepsake Refillable Deodorant, Smooth Finish Pomade |
| `chamomile essential oil` | Argan Evening Face Oil |
| `German chamomile essential oil` | Chamomile Calm Face Oil |
| `cypress essential oil` | Low Tide Texture Spray |
| `eucalyptus essential oil` | Raked Sea Salt Bar |
| `orange essential oil` | Morning Coffee Kitchen Bar, Solid Lotion Bar |
| `peppermint essential oil` | Chalk and Mint Toothpaste, Charcoal Tooth Powder, Fluoride Tooth Tablets, Foot and Shoe Powder, Peppermint Foot Butter, Peppermint Lip Balm, Peppermint Swim Shampoo Bar, Peppermint Tooth Tablets, Peppermint Wake-Up Bar, Pumice Foot Bar, Refillable Floss, Tea Tree Scalp Bar |
| `rosemary essential oil` | Gardener's Hand Bar, Rosemary Rinse-Free Body Powder, Rosemary Shampoo Bar, Scalp Clay Mask |
| `sandalwood essential oil` | Kaolin Shave Soap |
| `tea tree essential oil` | Charcoal Clay Mask, Light Layer Face Oil, Tea Tree Deodorant Cream, Tea Tree Foaming Cleanser, Tea Tree Scalp Bar |
| `essential oils vary by bar` | Travel Shampoo Trio |
| `bergamot peel oil` | Sugar and Olive Body Scrub |
| `lemon peel oil` | Featherweight Conditioner Bar, Kaolin Lift Shampoo Bar, Sea Salt Body Scrub |
| `cinnamon bark oil` | Cinnamon Tooth Tablets |
| `orange blossom extract` | Argan Gloss Shampoo Bar, Argan Slip Conditioner Bar |
| `vanilla extract` | Coconut Curl Shampoo Bar, Coconut Deodorant Stick, Gentle Tooth Tablets, Lip Sugar Scrub, Overnight Lip Mask |
| `chamomile extract` | Chamomile Light Shampoo Bar, Chamomile Night Bar |
| `chamomile flower powder` | Chamomile Light Shampoo Bar, Kaolin Rest Mask |
| `clove powder` | Baking Soda Tooth Powder |
| `rosemary leaf powder` | Rosemary Rinse-Free Body Powder, Rosemary Shampoo Bar |

**Soap Ends Sampler** (`soap-ends-sampler`) counts too, though no part of its list matches. It reads "Varies by bag;
every soap in the shop's range may be included," and several of those soaps are scented.

## Looks scented, and doesn't count

| Ingredient | Why not |
|---|---|
| `rosemary leaf extract` | Keeps oils fresh. The Rosemary concept says "a trace that keeps oils fresh doesn't count." In Elbow and Heel Butter and Matte Clay Paste, and in Sea Salt Body Scrub, which counts for its lemon peel oil |
| `calendula extract`, `calendula petal powder`, `dried calendula petals`, and the calendula-infused oils | There for comfort or looks. Calendula Quiet Bar is tagged Fragrance-Free and uses two of them |
| `marshmallow root extract`, `flaxseed extract`, `sunflower seed extract` | There for slip, hold and conditioning |
| `spent hops`, `rye extract`, `spent barley grain` | Brewery leftovers, there for scrub. A guide says the grain "smells faintly of toast" |
| `coffee grounds`, `used coffee grounds` | Grit. They smell of coffee, but they're what the product is made of |
| `cocoa butter`, `coconut oil`, `plum kernel oil`, `argan oil`, `shea butter`, `honey`, `beeswax` | What the product is made of, with a smell of its own |
| `evening primrose oil`, `grapeseed oil`, `broccoli seed oil`, `oat oil`, `castor oil` | Oils for skin or hair, not fragrant oils |
| `salicylic acid (willow-derived)`, `xylitol`, `erythritol` | An active ingredient and two sweeteners, with no scent |

**No added scent isn't no smell.** The shop's own text says these smell of something, and their
ingredient lists show nothing added for it: Cocoa Lip Butter, Cocoa Night Body Butter and Cocoa Detangling Conditioner Bar
(chocolate), Plum Kernel Face Oil (marzipan), Coffee Body Scrub (coffee), Coconut Summer Body Butter (coconut) and Frizz
Tamer Argan Drops (nuts). They pass the switch.

## Close calls

- **Chamomile extract and flower powder count.** The shop's Chamomile concept says "the scent does half the work," and
  Chamomile Light Shampoo Bar "does smell of hay and apples." This alone leaves out Chamomile Light Shampoo Bar, Chamomile
  Night Bar and Kaolin Rest Mask.
- **Vanilla, clove and cinnamon count** where they're flavors, in toothpaste and lip care, since they're smelled as well
  as tasted.
- **Rosemary leaf powder counts.** Both products with it also list rosemary essential oil, so it changes nothing.

## Tools, left out of the switch

A tool isn't "unscented," so it's neither shown nor counted. Nine:

- Under Tools and Accessories, all five: `bamboo-toothbrush`, `cedar-soap-dish`, `refillable-floss`, `silk-floss`,
  `steel-toothbrush-with-changing-heads`
- Under Shaving: `birch-shaving-brush`, `double-edge-blades`, `everyday-safety-razor`
- Under Hair Styling: `beechwood-wide-comb`

Refillable Floss lists peppermint essential oil, and Silk Floss nothing scented. Both are left out as tools, by the
shop's own product type.

## What the switch should show

Of 100 products, 52 have added scent, 9 are tools, and **39 have no added scent**, among them all 13 tagged Fragrance-Free:

`aloe-cooling-mask`, `aloe-curl-gel`, `aloe-gel-cleanser`, `aloe-shave-cream`, `beekeepers-lip-balm`,
`brewers-grain-bar`, `calendula-after-shave-balm`, `calendula-quiet-bar`, `calendula-rest-face-oil`,
`cocoa-detangling-conditioner-bar`, `cocoa-lip-butter`, `cocoa-night-body-butter`, `coconut-curl-conditioner-bar`,
`coconut-summer-body-butter`, `coffee-body-scrub`, `color-keeper-conditioner-bar`, `color-keeper-shampoo-bar`,
`elbow-and-heel-butter`, `everyday-unscented-shampoo-bar`, `frizz-tamer-argan-drops`, `jojoba-melt-cleansing-balm`,
`jojoba-pre-shave-oil`, `jojoba-simple-face-oil`, `matte-clay-paste`, `oat-cream-mask`,
`oat-milk-cleansing-powder`, `oat-polish`, `oatfield-bar`, `olive-squalane-drops`, `plain-lip-balm`,
`plain-olive-castile-bar`, `plum-kernel-face-oil`, `soft-clay-cleansing-powder`, `travel-shave-tin`,
`two-stone-face-bar`, `unscented-conditioner-bar`, `unscented-cream-deodorant`, `unscented-shea-balm`,
`zinc-day-lip-balm`
