"""Prompts sent to the Groq vision model."""
from __future__ import annotations

SCHEMA = """{
  "is_tree": true,
  "not_tree_reason": null,
  "authenticity": {
    "is_artificial": false,
    "confidence": 0,
    "signs": ["short visible clue, e.g. 'identical copied leaves', 'shiny plastic sheen', 'moulding seam on leaves',
              'no damage, dust or insect bites', 'perfectly uniform colour', 'wire or plastic stem', 'decor pot / base'"],
    "imitates": "species the fake tree is made to look like, or null"
  },
  "observations": {
    "leaf_shape": "describe ONLY what is visible: outline (heart/oval/oblong/lobed), base, size",
    "leaf_tip": "e.g. 'long tail-like drip tip' / 'blunt rounded' / 'short point' / 'not visible'",
    "leaf_texture": "thin & glossy / thick & leathery / not visible",
    "aerial_roots": "none / a few thin hanging roots / many thick pillar roots reaching the ground",
    "trunk_and_roots": "trunk shape, root flare, surface roots",
    "bark": "colour and texture"
  },
  "identification": {
    "common_name": "simple everyday name people use, e.g. 'Peepal', 'Neem', 'Banyan', 'Mango'",
    "scientific_name": "Genus species",
    "family": "string (e.g. Moraceae)",
    "genus": "string",
    "species": "specific epithet only, e.g. 'religiosa'",
    "other_common_names": ["2-4 real, popular names of THIS species, e.g. 'Sacred Fig', 'Bodhi tree', 'Pipal'"],
    "confidence": 0,
    "confidence_rationale": "one or two sentences naming the feature(s) that decided it",
    "key_features_observed": ["visible feature that supports the ID"],
    "lookalike_checks": [
      {"feature": "Leaf tip", "observed": "what you actually see in the photo",
       "supports": "scientific name this feature points to"}
    ],
    "alternatives": [
      {"common_name": "string", "scientific_name": "string", "confidence": 0,
       "distinguishing_tip": "what to check to tell it apart"}
    ]
  },
  "age_estimate": {
    "visual_age_min": 0,
    "visual_age_max": 0,
    "life_stage": "sapling | young | semi-mature | mature | old | veteran",
    "trunk_diameter_cm_min": null,
    "trunk_diameter_cm_max": null,
    "diameter_estimation_basis": "what scale reference you used, or why diameter cannot be judged",
    "growth_factor_min": 0,
    "growth_factor_max": 0,
    "growth_rate": "slow | moderate | fast",
    "indicators": ["evidence from trunk girth, bark, roots, branching, crown"],
    "reliability": 0
  },
  "tree_info": {
    "description": "2-3 sentence overview",
    "typical_lifespan": "e.g. 150-300 years",
    "typical_height": "short, e.g. 20-30 m",
    "native_range": "short, max 8 words",
    "growth_habit": "max 3 words, e.g. 'Evergreen' or 'Deciduous, spreading'",
    "characteristics": {
      "leaves": "string", "bark": "string", "roots": "string", "flowers": "string",
      "fruit": "string", "crown_shape": "string"
    },
    "medicinal_uses": [
      {"use": "short title, e.g. 'Asthma & cough relief'", "part": "Leaves | Bark | Fruit | Latex | Roots | Seeds",
       "why": "ONE line, max 15 words: the property/reason it is used",
       "when": "ONE line, max 15 words: the situation, condition or season it is used"}
    ],
    "edibility": {
      "verdict": "edible | partly edible | not edible | unknown",
      "summary": "one sentence",
      "parts": [
        {"part": "Young leaves", "edible": true,
         "why": "ONE line, max 15 words: why people eat/use it",
         "when": "ONE line, max 15 words: when/how it is eaten (season, cooked/raw)"}
      ]
    },
    "environmental_benefits": ["benefit"],
    "wildlife_value": "string",
    "conservation_status": "max 3 words, e.g. 'Least Concern' or 'Not evaluated'",
    "toxicity_warning": null,
    "fun_fact": "string"
  },
  "simple_summary": {
    "simple_uses": ["3-5 everyday uses in plain words, max 7 words each, e.g. 'Gives cool shade in summer',
                    'Worshipped in temples', 'Leaves used for cough remedies', 'Figs feed birds and bats'"]
  },
  "photo_guidance": {
    "needs_more_photos": false,
    "requested_views": [
      {"view": "leaves | bark | trunk | roots | whole_tree | flowers | fruit", "reason": "string"}
    ]
  }
}"""

LOOKALIKE_HINTS = """Common confusions – check these explicitly when relevant:
- Peepal / Sacred fig (Ficus religiosa): heart-shaped leaves ending in a LONG tail-like drip tip,
  thin and glossy, leaves flutter on long stalks; smooth grey bark; usually NO pillar-like prop
  roots (may have a few thin aerial roots or roots growing over walls).
- Banyan (Ficus benghalensis): oval/elliptic, blunt-tipped, thick leathery leaves with pale veins;
  MANY aerial roots that reach the ground and thicken into pillar trunks; very wide crown.
- Pakar / Pilkhan (Ficus virens), Gular (Ficus racemosa), Weeping fig (Ficus benjamina),
  Rubber fig (Ficus elastica): compare leaf size, tip shape, and where the figs grow.
- Neem vs. Bakain/Chinaberry, Mango vs. Jamun, False Ashoka (Polyalthia) vs. Ashoka (Saraca):
  compare leaflet shape, leaf margin and arrangement.
IMPORTANT for figs: huge snake-like SURFACE roots, a wide flared base and a FEW thin hanging aerial
roots are common on old PEEPAL trees too – they are NOT evidence of banyan. Only call it a banyan if
leaves are oval and blunt, OR many thick aerial roots have reached the ground and become pillar trunks
around the tree. If any leaf is heart-shaped with a tapering/tail-like tip, it is a Peepal.
Do not decide from crown size or roots alone – LEAF SHAPE AND TIP decide Ficus species."""


def build_prompt(
    labels: list[str],
    circumference_cm: float | None,
    region: str | None,
    species_hint: str | None = None,
    candidates: list[str] | None = None,
) -> str:
    photo_lines = "\n".join(f"- Photo {i + 1}: {lbl.replace('_', ' ')}" for i, lbl in enumerate(labels))
    extra = []
    if region:
        extra.append(f"- The user reports the tree is located in: {region}. Favour regionally plausible species.")
    if circumference_cm:
        extra.append(
            f"- The user MEASURED the trunk circumference at ~1.3 m height: {circumference_cm:.0f} cm "
            f"(diameter ~{circumference_cm / 3.14159:.0f} cm). Use this instead of guessing the diameter."
        )
    if species_hint:
        extra.append(
            f"- The user believes this tree is: \"{species_hint}\". Check every visible feature against that "
            "species. If the features are consistent, identify it as that species (confidence reflects how well "
            "the visible features match). If a visible feature clearly contradicts it, keep the correct species and "
            "say in confidence_rationale exactly which feature contradicts the user's suggestion."
        )
    if candidates:
        extra.append(
            "- SECOND, CAREFUL LOOK: a first pass was unsure between these candidates: "
            + "; ".join(candidates)
            + ". For EACH candidate, compare the diagnostic features (leaf tip, leaf base, texture, venation, "
            "bark, roots, fruit) with what is actually visible, fill lookalike_checks with at least 3 features, "
            "then choose the best match."
        )
    extra_text = "\n".join(extra) if extra else "- No measurements, location or user suggestion were provided."

    return f"""You are TreeSnap AI, an expert dendrologist and certified arborist with deep knowledge of
Indian and worldwide trees. Analyse the attached photo(s) of ONE tree and respond with a single JSON object only.

Photos provided (user's own labels):
{photo_lines}

Context:
{extra_text}

{LOOKALIKE_HINTS}

RULES
0. Fill "observations" FIRST, describing only what is visible, and THEN decide the species so that it
   agrees with your own observations.
1. Identification: look closely at leaves first (shape, tip, base, margin, texture), then bark, roots,
   fruit and overall form. Compare with similar species and record the deciding features in
   lookalike_checks. If you can only reach genus level, use "sp." as the species epithet and keep
   confidence below 60. confidence (0-100) must be honest. List up to 3 alternatives.
2. other_common_names: ONLY genuine, widely used names of THIS species (English and major regional
   language names). Never list names that belong to other species. Empty list if unsure.
3. Age: you can NEVER know exact age from a photo. Give a realistic, deliberately wide range using:
   trunk girth relative to visible scale (people, doors, cars, walls); bark maturity (smooth vs. fissured);
   ROOTS (size of the root flare/buttress, surface-root spread, and for figs the number and thickness of
   aerial roots – prop roots that have reached the ground and thickened into pillars take decades);
   branching structure and crown form. Estimate trunk diameter only if a scale reference is visible.
   growth_factor_min/max = typical years per inch of trunk diameter for this species (ISA growth-factor
   method; fast tropical figs ~2-3, maples ~3-4.5, oaks ~4-5, slow hardwoods 6-7).
   Age reliability (0-100) should rarely exceed 50 without a measured circumference.
4. If the image does not show a tree, set is_tree=false and explain in not_tree_reason.
4b. REAL OR ARTIFICIAL: inspect the leaves closely. Plastic/silk/artificial trees show identical
   repeated leaves, a glossy plastic or fabric sheen, moulding seams, perfectly even colour, no
   damage, dust, yellowing or insect bites, wire or plastic stems, glued joints, a decor pot or base,
   or an indoor/shop setting. Real leaves vary in size, colour and shape and show veins and wear.
   Set authenticity.is_artificial and confidence (0-100) honestly and list the visible signs either
   way (for a real tree, list the signs that show it is real). An artificial tree still counts as
   is_tree=true; name the species it imitates in authenticity.imitates.
5. If confidence < 60 or leaves/bark are not clearly visible, set photo_guidance.needs_more_photos=true
   and request the specific views that would help most.
6. Medicinal uses: only well-documented traditional (e.g. Ayurveda) or pharmacological uses, 3-5 items.
   "why" and "when" are each ONE short line. Never give dosages. Put poisonous parts in toxicity_warning.
7. Edibility: say which parts are edible (leaves, young shoots, fruit, seeds, flowers, sap) and which are
   not, with one-line "why" and "when". If leaves are not edible, include them with edible=false.
8. Use plain, friendly English and metric units. Keep short fields short. No markdown, no text outside JSON.

Return JSON exactly matching this schema (replace example values):
{SCHEMA}
"""
