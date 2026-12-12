// Registry of the studies behind the health statements shown in the app.
//
// Every entry comes from Fasting/ (fichas > verified syntheses). Rules:
// - `doi` is copied from Fasting/bibliografia-ayuno.md or the study's ficha; never typed from memory.
// - `read: 'completo'` only when a ficha built from the full text exists; those may carry a location
//   (`at` on the fact: section heading and paragraph number, counted in the PubMed Central full text).
// - `read: 'resumen'` = abstract only: PROVISIONAL. The UI marks it and does not present it as backing.
// - `pages` is the article's page range in the journal (PubMed citation). The exact page of a finding
//   is only filled in (`at.page`) once checked against the journal PDF; until then it is left out.
// Citations and section headings stay in the article's language (not translated).

import { t } from '../i18n/index.js';

const src = (cite, doi, read, extra = {}) => Object.freeze({ cite, doi, read, ...extra });

export const SOURCES = Object.freeze({
  // --- Full text read, ficha in Fasting/fichas/ ---
  'Anton 2017': src(
    /* i18n-ignore */ 'Anton SD, Moehl K, Donahoo WT, et al. Flipping the Metabolic Switch: Understanding and Applying the Health Benefits of Fasting. Obesity. 2018;26(2):254-268.',
    '10.1002/oby.22065',
    'completo',
  ),
  'Jordan 2019': src(
    /* i18n-ignore */ 'Jordan S, Tung N, Casanova-Acebes M, et al. Dietary Intake Regulates the Circulating Inflammatory Monocyte Pool. Cell. 2019;178(5):1102-1114.e17.',
    '10.1016/j.cell.2019.07.050',
    'completo',
  ),
  'Pietzner 2024': src(
    /* i18n-ignore */ 'Pietzner M, Uluvar B, Kolnes KJ, et al. Systemic proteome adaptions to 7-day complete caloric restriction in humans. Nature Metabolism. 2024;6(4):764-777.',
    '10.1038/s42255-024-01008-9',
    'completo',
  ),
  'Scheer 2013': src(
    /* i18n-ignore */ 'Scheer FAJL, Morris CJ, Shea SA. The Internal Circadian Clock Increases Hunger and Appetite in the Evening Independent of Food Intake and Other Behaviors. Obesity. 2013;21(3):421-423.',
    '10.1002/oby.20351',
    'completo',
  ),
  'Forman 2017': src(
    /* i18n-ignore */ 'Forman EM, Schumacher LM, Crosby R, et al. Ecological Momentary Assessment of Dietary Lapses Across Behavioral Weight Loss Treatment: Characteristics, Predictors, and Relationships with Weight Change. Annals of Behavioral Medicine. 2017;51(5):741-753.',
    '10.1007/s12160-017-9897-x',
    'completo',
  ),
  'Klempel 2010': src(
    /* i18n-ignore */ 'Klempel MC, Bhutani S, Fitzgibbon M, Freels S, Varady KA. Dietary and physical activity adaptations to alternate day modified fasting: implications for optimal weight loss. Nutrition Journal. 2010;9:35.',
    '10.1186/1475-2891-9-35',
    'completo',
  ),
  'Rathomi 2025': src(
    /* i18n-ignore */ 'Rathomi HS, Mavaddat N, Katzenellenbogen JM, Thompson SC. Navigating challenges and adherence in time-restricted eating: A qualitative study. Nutrition & Dietetics. 2025;82(4):423-433.',
    '10.1111/1747-0080.12922',
    'completo',
  ),
  'Ravussin 2019': src(
    /* i18n-ignore */ 'Ravussin E, Beyl RA, Poggiogalle E, Hsia DS, Peterson CM. Early Time-Restricted Feeding Reduces Appetite and Increases Fat Oxidation But Does Not Affect Energy Expenditure in Humans. Obesity. 2019;27(8):1244-1254.',
    '10.1002/oby.22518',
    'completo',
  ),

  // Mesa (calories and meals). Fichas added with Fasting/calorias-y-comidas.md.
  'Lin 2023': src(
    /* i18n-ignore */ 'Lin S, Cienfuegos S, Ezpeleta M, et al. Time-Restricted Eating Without Calorie Counting for Weight Loss in a Racially Diverse Population: A Randomized Controlled Trial. Annals of Internal Medicine. 2023;176(7):885-895.',
    '10.7326/M23-0052',
    'completo',
  ),
  'Shukla 2015': src(
    /* i18n-ignore */ 'Shukla AP, Iliescu RG, Thomas CE, Aronne LJ. Food Order Has a Significant Impact on Postprandial Glucose and Insulin Levels. Diabetes Care. 2015;38(7):e98-e99.',
    '10.2337/dc15-0429',
    'completo',
  ),
  // Key without the umlaut so it matches the ficha file name (ficha-jager-2017.md).
  'Jager 2017': src(
    /* i18n-ignore */ 'Jäger R, Kerksick CM, Campbell BI, et al. International Society of Sports Nutrition Position Stand: protein and exercise. Journal of the International Society of Sports Nutrition. 2017;14:20.',
    '10.1186/s12970-017-0177-8',
    'completo',
  ),
  // Ficha limited to the diet sections of the guideline.
  'Jensen 2014': src(
    /* i18n-ignore */ 'Jensen MD, Ryan DH, Apovian CM, et al. 2013 AHA/ACC/TOS Guideline for the Management of Overweight and Obesity in Adults. Circulation. 2014;129(25 Suppl 2):S102-S138.',
    '10.1161/01.cir.0000437739.71477.ee',
    'completo',
  ),
  'Levinson 2017': src(
    /* i18n-ignore */ 'Levinson CA, Fewell L, Brosof LC. My Fitness Pal calorie tracker usage in the eating disorders. Eating Behaviors. 2017;27:14-16.',
    '10.1016/j.eatbeh.2017.08.003',
    'completo',
  ),

  // --- Abstract only: provisional until a full-text ficha exists ---
  'Rothman 1991': src(
    /* i18n-ignore */ 'Rothman DL, Magnusson I, Katz LD, et al. Quantitation of Hepatic Glycogenolysis and Gluconeogenesis in Fasting Humans With 13C NMR. Science. 1991.',
    '10.1126/science.1948033',
    'resumen',
  ),
  'Klein 1993': src(
    /* i18n-ignore */ 'Klein S, Sakurai Y, Romijn JA, et al. Progressive alterations in lipid and glucose metabolism during short-term fasting in young adult men. American Journal of Physiology-Endocrinology and Metabolism. 1993.',
    '10.1152/ajpendo.1993.265.5.E801',
    'resumen',
  ),
  'Deru 2021': src(
    /* i18n-ignore */ 'Deru LS, Bikman BT, Davidson LE, et al. The Effects of Exercise on β-Hydroxybutyrate Concentrations over a 36-h Fast: A Randomized Crossover Study. Medicine & Science in Sports & Exercise. 2021.',
    '10.1249/MSS.0000000000002655',
    'resumen',
  ),
  'Hartman 1992': src(
    /* i18n-ignore */ 'Hartman et al. Augmented growth hormone (GH) secretory burst frequency and amplitude mediate enhanced GH secretion during a two-day fast in normal men. The Journal of Clinical Endocrinology & Metabolism. 1992.',
    '10.1210/jcem.74.4.1548337',
    'resumen',
  ),
  'Zauner 2000': src(
    /* i18n-ignore */ 'Zauner C, Schneeweiss B, Kranz A, et al. Resting energy expenditure in short-term starvation is increased as a result of an increase in serum norepinephrine. The American Journal of Clinical Nutrition. 2000.',
    '10.1093/ajcn/71.6.1511',
    'resumen',
  ),
  'Vendelbo 2014': src(
    /* i18n-ignore */ 'Vendelbo MH, Møller AB, Christensen B, et al. Fasting Increases Human Skeletal Muscle Net Phenylalanine Release and This Is Associated with Decreased mTOR Signaling. PLoS ONE. 2014.',
    '10.1371/journal.pone.0102031',
    'resumen',
  ),
  'Sciarrillo 2021': src(
    /* i18n-ignore */ 'Sciarrillo CM, Keirns BH, Elliott DC, et al. The effect of black coffee on fasting metabolic markers and an abbreviated fat tolerance test. Clinical Nutrition ESPEN. 2021.',
    '10.1016/j.clnesp.2020.11.020',
    'resumen',
  ),
  'Greyling 2020': src(
    /* i18n-ignore */ 'Greyling A, Appleton KM, Raben A, et al. Acute glycemic and insulinemic effects of low-energy sweeteners: a systematic review and meta-analysis of randomized controlled trials. The American Journal of Clinical Nutrition. 2020.',
    '10.1093/ajcn/nqaa167',
    'resumen',
  ),
  'Kresge 2015': src(
    /* i18n-ignore */ 'Kresge DL, Melanson K. Chewing gum increases energy expenditure before and after controlled breakfasts. Applied Physiology, Nutrition, and Metabolism. 2015.',
    '10.1139/apnm-2014-0232',
    'resumen',
  ),
  'Deru 2024': src(
    /* i18n-ignore */ 'Deru L, Gipson E, Hales K, et al. The Effects of a High-Carbohydrate versus a High-Fat Shake on Biomarkers of Metabolism and Glycemic Control When Used to Interrupt a 38-h Fast: A Randomized Crossover Study. Nutrients. 2024.',
    '10.3390/nu16010164',
    'resumen',
  ),
});

// Link to the official article (publisher, through the DOI resolver). Never our own library.
export const paperUrl = (ref) => (SOURCES[ref] ? `https://doi.org/${SOURCES[ref].doi}` : null);

// A source is either a registry reference ({ ref, at? }) or inline ({ cite, doi, read, at? }).
const entry = (s) => (s && SOURCES[s.ref]) || (s && s.cite && s.doi ? s : null);

// A statement counts as backed only when at least one of its sources was read in full.
export function isBacked(sources = []) {
  return (sources ?? []).some((s) => entry(s)?.read === 'completo');
}

// Sources of a fact joined with their registry entry; unknown refs are dropped.
export function resolveSources(sources = []) {
  return (sources ?? [])
    .filter((s) => entry(s))
    .map((s) => {
      const e = entry(s);
      return { cite: e.cite, doi: e.doi, read: e.read === 'completo' ? 'completo' : 'resumen', ref: s.ref ?? null, at: s.at ?? null };
    });
}

// "Sección «Results», párrafo 1": where the finding is in the article.
export function locationText(at) {
  if (!at) return '';
  const sec = at.section;
  const base = at.paragraph ? t`Sección «${sec}», párrafo ${at.paragraph}` : t`Sección «${sec}»`;
  const table = at.table ? t` y tabla ${at.table}` : '';
  const page = at.page ? t`, página ${at.page}` : '';
  return `${base}${table}${page}`;
}

export const SCIENCE_HINT = t('🔬 = hay un estudio detrás. Tócalo para abrir el artículo oficial.');
export const PROVISIONAL_NOTE = t('PROVISIONAL: leído solo en resumen. Aún no cuenta como respaldo.');
export const LOCATION_NOTE = t('Párrafos contados en el texto completo de PubMed Central.');
