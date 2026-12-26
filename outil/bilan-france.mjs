// Généré par npm run france:kit depuis le dépôt de l'application Ma Météo (scripts/france-kit.ts) : ne pas
// modifier ici. Usage : node bilan-france.mjs --inputs entrees.json --out bilan.json [--previous publie.json]
// [--readings dossier] [--cache dir]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
// src/features/france/domain/years.ts
/**
* Le bilan `summary` précédé des années de `past` qu'il n'a pas : celles d'avant sa première année, dans l'ordre.
* Ses propres années comptent toujours, même quand `past` en a une autre version. Sert à l'application (les années
* passées de france-history.json) comme à la tâche quotidienne (les années finies de la copie publiée).
*/
function withPastYears(summary, past) {
	const first = summary.years[0].year;
	const older = past.filter((year) => year.year < first).sort((a, b) => a.year - b.year);
	return older.length === 0 ? summary : {
		...summary,
		years: [...older, ...summary.years]
	};
}
// src/features/forecast/domain/normals.ts
var DAYS = 366;
/** Le premier jour de chaque mois dans une année bissextile. */
var MONTH_STARTS = [
	0,
	31,
	60,
	91,
	121,
	152,
	182,
	213,
	244,
	274,
	305,
	335
];
/** Le rang d'une date (« 2026-12-03 ») dans une année bissextile : 0 le 1er janvier, 59 le 29 février, 365 le 31 décembre. */
function dayOfYear(date) {
	const month = Number(date.slice(5, 7));
	const day = Number(date.slice(8, 10));
	return MONTH_STARTS[month - 1] + day - 1;
}
var round1 = (value) => Math.round(value * 10) / 10;
var MONTH_LENGTHS = [
	31,
	29,
	31,
	30,
	31,
	30,
	31,
	31,
	30,
	31,
	30,
	31
];
/** Le milieu de chaque mois, en rang de jour : là où vaut sa moyenne mensuelle. */
var MID_MONTHS = MONTH_STARTS.map((start, month) => start + (MONTH_LENGTHS[month] - 1) / 2);
/** La longueur moyenne de chaque mois, février compris (28,25 jours) : pour répartir un cumul mensuel. */
var AVERAGE_MONTH_LENGTHS = [
	31,
	28.25,
	31,
	30,
	31,
	30,
	31,
	31,
	30,
	31,
	30,
	31
];
/**
* Des normales jour par jour à partir de moyennes mensuelles (celles des fiches de Météo-France) : chaque
* moyenne vaut au milieu de son mois, et les jours entre deux milieux de mois sont interpolés en ligne droite,
* du 16 décembre au 16 janvier compris. `rainfall`, s'il est là, donne les cumuls mensuels moyens de pluie (mm),
* ramenés à une pluie moyenne par jour avant d'être interpolés de même.
*/
function fromMonthly(minima, maxima, rainfall, windMetresPerSecond) {
	const daily = (monthly) => Array.from({ length: DAYS }, (_, day) => {
		const position = day < MID_MONTHS[0] ? day + DAYS : day;
		const month = day < MID_MONTHS[0] ? 11 : MID_MONTHS.findLastIndex((middle) => middle <= day);
		const next = (month + 1) % 12;
		const from = MID_MONTHS[month];
		const to = next === 0 ? MID_MONTHS[0] + DAYS : MID_MONTHS[next];
		const share = (position - from) / (to - from);
		return round1(monthly[month] + (monthly[next] - monthly[month]) * share);
	});
	let normals = {
		min: daily(minima),
		max: daily(maxima)
	};
	if (rainfall) normals = {
		...normals,
		rain: daily(rainfall.map((total, month) => total / AVERAGE_MONTH_LENGTHS[month]))
	};
	if (windMetresPerSecond) normals = {
		...normals,
		wind: daily(windMetresPerSecond.map((speed) => speed * 3.6))
	};
	return normals;
}
// src/features/forecast/data/station-normals.ts
var MINIMA = 7;
var MAXIMA = 19;
var RAIN_FIRST_YEAR = 31;
var RAIN = 33;
var WIND_FIRST_YEAR = 45;
var WIND = 47;
var GUST_DAYS = 59;
/** Un bloc de colonnes présent : sa première année est un nombre, et ses valeurs sont là. */
var hasBlock = (row, first, end) => typeof row[first] === "number" && row.length >= end;
var hasRain = (row) => hasBlock(row, RAIN_FIRST_YEAR, 45);
var hasWind = (row) => hasBlock(row, WIND_FIRST_YEAR, 71);
/** Les douze valeurs mensuelles qui commencent à la colonne `from`. */
var months = (row, from) => row.slice(from, from + 12);
/** Les normales d'une station, jour par jour, depuis ses moyennes mensuelles (pluie et vent, si elle en a). */
function stationNormals(row) {
	const wind = hasWind(row);
	const normals = fromMonthly(months(row, MINIMA), months(row, MAXIMA), hasRain(row) ? months(row, RAIN) : void 0, wind ? months(row, WIND) : void 0);
	return wind ? {
		...normals,
		gustDays: months(row, GUST_DAYS)
	} : normals;
}
// scripts/france-map.ts
/**
* La projection de la carte des régions : longitude × cos 46,2°, comme le reste de l'application. Seule dans son
* module, sans rien lire ni écrire, pour que le bilan quotidien (scripts/france-summary-core.ts) s'en serve sans
* charger le script des contours.
*/
/** Le cadre de la carte : la métropole et la Corse. */
var MAP_BOX = {
	west: -5.3,
	east: 9.7,
	south: 41.3,
	north: 51.15
};
var COS = Math.cos((MAP_BOX.south + MAP_BOX.north) / 2 * Math.PI / 180);
var SCALE = 1e3 / ((MAP_BOX.east - MAP_BOX.west) * COS);
Math.round((MAP_BOX.north - MAP_BOX.south) * SCALE);
/** Longitude et latitude → position sur la carte (x vers l'est, y vers le sud). */
var project = (longitude, latitude) => [(longitude - MAP_BOX.west) * COS * SCALE, (MAP_BOX.north - latitude) * SCALE];
// scripts/france-summary-core.ts
/**
* Le calcul du bilan de la France et de ses régions depuis le 1er janvier : l'indicateur thermique national jour
* par jour, et l'écart à la normale de la température et de la pluie dans chacune des 13 régions de la métropole.
* Tout vient des relevés quotidiens de Météo-France sur data.gouv.fr (Licence Ouverte 2.0, sans clé, mis à jour
* chaque jour) et des normales 1991-2020 de l'application.
*
* L'indicateur thermique national est la moyenne des températures moyennes quotidiennes ((minimale + maximale) / 2)
* de 30 stations, toutes du même poids : la liste que publie Infoclimat, qui redonne les vagues de chaleur de 2026
* telles que Météo-France les a annoncées. Un jour où des stations manquent, l'indicateur est la normale du jour
* plus l'écart moyen des stations présentes, s'il y en a au moins 25.
*
* Une région : chaque station y donne son écart moyen (température) ou le rapport de son cumul à son cumul normal
* (pluie), si elle a des relevés au moins 9 jours sur 10. La région en fait la moyenne pondérée par la surface :
* chaque maille de 5,5 km de la carte des régions (france-regions.json) compte pour la station de la région la plus
* proche. Ce n'est pas le bilan de Météo-France (qui interpole entre les stations), mais il en est proche.
*
* Ce module ne lit rien du dépôt : il reçoit les normales et les contours (SummaryInputs). Deux scripts s'en
* servent : scripts/build-france-summary.ts, dans ce dépôt, et scripts/france-kit.ts, la tâche quotidienne du
* dépôt public (npm run france:kit).
*/
var DATASET = "https://www.data.gouv.fr/api/1/datasets/donnees-climatologiques-de-base-quotidiennes/";
/**
* Les 30 stations de l'indicateur thermique national, par indicatif Météo-France (et indicatif OMM). Reims-Prunay
* n'a pas de fiche climatologique : ses normales sont celles que calcule scripts/build-station-computed.ts.
*/
var ITN_STATIONS = [
	"06088001",
	"13054001",
	"14137001",
	"16089001",
	"20148001",
	"21473001",
	"25056001",
	"26198001",
	"29075001",
	"30189001",
	"31069001",
	"33281001",
	"35281001",
	"36063001",
	"44020001",
	"45055001",
	"47091001",
	"51449002",
	"54526001",
	"58160001",
	"59343001",
	"63113001",
	"64549001",
	"66136001",
	"67124001",
	"69029001",
	"72181001",
	"73054001",
	"75114001",
	"86027001"
];
/** Une station compte dans sa région si elle a des relevés au moins 9 jours sur 10 de la période. */
var MIN_DAYS_SHARE = .9;
/** Le pas de la grille des surfaces, en unités de la carte des régions (environ 1,1 km chacune). */
var GRID_STEP = 5;
var REGION_OF = new Map(Object.entries({
	"11": [
		"75",
		"77",
		"78",
		"91",
		"92",
		"93",
		"94",
		"95"
	],
	"24": [
		"18",
		"28",
		"36",
		"37",
		"41",
		"45"
	],
	"27": [
		"21",
		"25",
		"39",
		"58",
		"70",
		"71",
		"89",
		"90"
	],
	"28": [
		"14",
		"27",
		"50",
		"61",
		"76"
	],
	"32": [
		"02",
		"59",
		"60",
		"62",
		"80"
	],
	"44": [
		"08",
		"10",
		"51",
		"52",
		"54",
		"55",
		"57",
		"67",
		"68",
		"88"
	],
	"52": [
		"44",
		"49",
		"53",
		"72",
		"85"
	],
	"53": [
		"22",
		"29",
		"35",
		"56"
	],
	"75": [
		"16",
		"17",
		"19",
		"23",
		"24",
		"33",
		"40",
		"47",
		"64",
		"79",
		"86",
		"87"
	],
	"76": [
		"09",
		"11",
		"12",
		"30",
		"31",
		"32",
		"34",
		"46",
		"48",
		"65",
		"66",
		"81",
		"82"
	],
	"84": [
		"01",
		"03",
		"07",
		"15",
		"26",
		"38",
		"42",
		"43",
		"63",
		"69",
		"73",
		"74"
	],
	"93": [
		"04",
		"05",
		"06",
		"13",
		"83",
		"84"
	],
	"94": ["20"]
}).flatMap(([region, departments]) => departments.map((department) => [department, region])));
/** La région d'une station, d'après les deux premiers chiffres de son indicatif ; null hors métropole. */
var regionOf = (stationId) => REGION_OF.get(stationId.slice(0, 2)) ?? null;
/**
* Le lecteur des lignes d'un fichier quotidien de data.gouv.fr, d'après sa première ligne : il rend les relevés
* d'une ligne si `keep` retient sa station, null sinon. Une valeur douteuse (code qualité 2) compte comme manquante.
*/
function dailyLineReader(header, keep) {
	const head = header.trim().split(";");
	const at = (name) => {
		const index = head.indexOf(name);
		if (index < 0) throw new Error(`colonne ${name} absente du fichier quotidien`);
		return index;
	};
	if (at("NUM_POSTE") !== 0) throw new Error("NUM_POSTE n'est pas la première colonne du fichier quotidien");
	const date = at("AAAAMMJJ");
	const columns = {
		rr: [at("RR"), at("QRR")],
		tn: [at("TN"), at("QTN")],
		tx: [at("TX"), at("QTX")]
	};
	return (line) => {
		const id = line.slice(0, line.indexOf(";"));
		if (id === "" || !keep(id)) return null;
		const cells = line.split(";");
		const value = ([column, quality]) => {
			const text = cells[column]?.trim() ?? "";
			return text === "" || cells[quality] === "2" ? null : Number(text);
		};
		return {
			id,
			date: cells[date],
			readings: {
				tn: value(columns.tn),
				tx: value(columns.tx),
				rr: value(columns.rr)
			}
		};
	};
}
/**
* Les relevés d'un fichier quotidien de data.gouv.fr (« Q_75_latest-2025-2026_RR-T-Vent.csv »), pour les stations
* que `keep` retient.
*/
function parseDailyFile(text, keep) {
	const lines = text.split(/\r?\n/);
	const read = dailyLineReader(lines[0], keep);
	const stations = /* @__PURE__ */ new Map();
	for (const line of lines.slice(1)) {
		const day = read(line);
		if (!day) continue;
		const days = stations.get(day.id) ?? /* @__PURE__ */ new Map();
		days.set(day.date, day.readings);
		stations.set(day.id, days);
	}
	return stations;
}
var MS_PER_DAY$1 = 864e5;
/** Les dates du 1er janvier de `year` à `to` (« AAAA-MM-JJ ») compris, au plus jusqu'au 31 décembre. */
function datesOf(year, to) {
	const end = Math.min(Date.UTC(year, 11, 31), Date.parse(`${to}T00:00:00Z`));
	const dates = [];
	for (let time = Date.UTC(year, 0, 1); time <= end; time += MS_PER_DAY$1) dates.push(new Date(time).toISOString().slice(0, 10));
	return dates;
}
var compact = (date) => date.replaceAll("-", "");
var mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
var round = (value, digits) => Number(value.toFixed(digits));
/** L'écart d'un jour à la normale de la station (°C), ou null sans minimale et maximale. */
function gapOn(station, date) {
	const day = station.days.get(compact(date));
	if (day?.tn == null || day.tx == null) return null;
	return (day.tn + day.tx) / 2 - station.mean[dayOfYear(date)];
}
/** La normale de l'indicateur, jour par jour (dayOfYear) : la moyenne des normales de ses stations. */
var indicatorNormals = (stations) => Array.from({ length: 366 }, (_, day) => mean(stations.map((station) => station.mean[day])));
/**
* L'indicateur thermique national d'une date : sa normale plus l'écart moyen des stations qui ont des relevés, s'il
* y en a au moins ITN_MIN_STATIONS ; null sinon.
*/
function indicatorOn(stations, normals, date) {
	const gaps = stations.map((station) => gapOn(station, date)).filter((gap) => gap !== null);
	return gaps.length >= 25 ? normals[dayOfYear(date)] + mean(gaps) : null;
}
function stationGap(station, dates) {
	const needed = dates.length * MIN_DAYS_SHARE;
	const gaps = dates.map((date) => gapOn(station, date)).filter((gap) => gap !== null);
	let observed = 0;
	let normal = 0;
	let rainDays = 0;
	if (station.rain) for (const date of dates) {
		const rr = station.days.get(compact(date))?.rr;
		if (rr == null) continue;
		observed += rr;
		normal += station.rain[dayOfYear(date)];
		rainDays += 1;
	}
	return {
		temperature: gaps.length >= needed && gaps.length > 0 ? mean(gaps) : null,
		rain: rainDays >= needed && normal > 0 ? observed / normal - 1 : null
	};
}
/** Les anneaux d'un tracé « M x,y L x,y … Z » de france-regions.json. */
var pathRings = (path) => path.split("M").filter((ring) => ring !== "").map((ring) => ring.replace("Z", "").split("L").map((pair) => pair.split(",").map(Number)));
/** Un point dans un anneau (règle pair-impair). */
function inRing([x, y], ring) {
	let inside = false;
	for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
		const [xi, yi] = ring[index];
		const [xj, yj] = ring[previous];
		if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
	}
	return inside;
}
/** Les mailles de la grille qui tombent dans une région, en unités de la carte. */
function regionCells(rings, width, height, step = GRID_STEP) {
	const cells = [];
	for (let y = step / 2; y < height; y += step) for (let x = step / 2; x < width; x += step) if (rings.some((ring) => inRing([x, y], ring))) cells.push([x, y]);
	return cells;
}
/**
* La moyenne pondérée par la surface : chaque maille vaut la valeur de la station la plus proche (en unités de
* la carte). null sans station.
*/
function areaMean(cells, stations) {
	if (stations.length === 0 || cells.length === 0) return null;
	let sum = 0;
	for (const [x, y] of cells) {
		let best = stations[0];
		let distance = Infinity;
		for (const station of stations) {
			const d = (station.at[0] - x) ** 2 + (station.at[1] - y) ** 2;
			if (d < distance) {
				distance = d;
				best = station;
			}
		}
		sum += best.value;
	}
	return sum / cells.length;
}
function areaGap(cells, stations) {
	const temperature = stations.flatMap((s) => s.temperature === null ? [] : [{
		at: s.at,
		value: s.temperature
	}]);
	const rain = stations.flatMap((s) => s.rain === null ? [] : [{
		at: s.at,
		value: s.rain
	}]);
	const t = areaMean(cells, temperature);
	const r = areaMean(cells, rain);
	return {
		temperature: t === null ? null : round(t, 2),
		rain: r === null ? null : round(100 * r, 1),
		stations: temperature.length,
		rainStations: rain.length
	};
}
/** Une option de la ligne de commande : « --cache dir ». */
var cliOption = (name) => {
	const index = process.argv.indexOf(`--${name}`);
	return index >= 0 ? process.argv[index + 1] : void 0;
};
async function fetchOk(url) {
	for (let attempt = 1;; attempt++) {
		const response = await fetch(url);
		if (response.ok) return response;
		if (attempt >= 3) throw new Error(`${url} : HTTP ${response.status}`);
		await new Promise((resolve) => setTimeout(resolve, 5e3 * attempt));
	}
}
/**
* Les fichiers quotidiens de chaque département de la métropole et de la Corse, par numéro : le plus récent, ou
* celui de la période `period` (« 1950-2024 »), de la sorte `kind`.
*/
async function departmentFiles(period, kind = "RR-T-Vent") {
	const dataset = await (await fetchOk(DATASET)).json();
	const files = /* @__PURE__ */ new Map();
	const title = new RegExp(`^QUOT_departement_(\\d\\d)_periode_((\\d{4})-(\\d{4}))_${kind}$`);
	for (const resource of dataset.resources) {
		const match = title.exec(resource.title);
		if (!match || Number(match[1]) > 95) continue;
		if (period !== void 0 && match[2] !== period) continue;
		const end = Number(match[4]);
		if ((files.get(match[1])?.end ?? 0) < end) files.set(match[1], {
			end,
			url: resource.url
		});
	}
	if (files.size < 90) throw new Error(`${files.size} départements seulement dans les relevés quotidiens`);
	return new Map([...files].sort().map(([department, { url }]) => [department, url]));
}
/** Les octets d'un fichier, lus dans `cache` s'il y est, sinon téléchargés (et gardés dans `cache` s'il est donné). */
async function cachedBytes(url, cache, name) {
	const file = cache ? join(cache, name) : null;
	if (file && existsSync(file)) return readFileSync(file);
	const bytes = Buffer.from(await (await fetchOk(url)).arrayBuffer());
	if (file) {
		mkdirSync(cache, { recursive: true });
		writeFileSync(file, bytes);
	}
	return bytes;
}
/** Une station, ses normales et ses relevés `days`. */
function climateOf(model, id, days) {
	const row = model.rowOf.get(id);
	const normals = stationNormals(row);
	return {
		id,
		latitude: row[2],
		longitude: row[3],
		mean: normals.min.map((min, day) => (min + normals.max[day]) / 2),
		rain: normals.rain ?? null,
		days
	};
}
function summaryModel(inputs) {
	const rowOf = new Map(inputs.rows.map((row) => [row[0], row]));
	const missing = ITN_STATIONS.filter((id) => !rowOf.has(id));
	if (missing.length > 0) throw new Error(`stations de l'indicateur sans normales : ${missing.join(", ")}`);
	const { map } = inputs;
	return {
		rowOf,
		normals: indicatorNormals(ITN_STATIONS.map((id) => climateOf({ rowOf }, id, /* @__PURE__ */ new Map()))),
		cells: new Map(map.regions.map((region) => [region.code, regionCells(pathRings(region.path), map.width, map.height)]))
	};
}
/** Les stations dont le calcul se sert : celles de la métropole qui ont des normales. */
var keptStation = (model) => (id) => model.rowOf.has(id) && regionOf(id) !== null;
var NO_DAYS = /* @__PURE__ */ new Map();
/** L'indicateur national d'une date, d'après les relevés `days`. */
function indicatorWith(model, days) {
	const indicator = ITN_STATIONS.map((id) => climateOf(model, id, days.get(id) ?? NO_DAYS));
	return (date) => indicatorOn(indicator, model.normals, date);
}
/**
* Une année du bilan, du 1er janvier à `lastDay` (au plus le 31 décembre) : l'indicateur national jour par jour,
* l'écart de chaque région et celui de la France, d'après les relevés `days` des stations.
*/
function summaryYear(model, days, year, lastDay) {
	const dates = datesOf(year, lastDay);
	const indicator = indicatorWith(model, days);
	const gaps = [...days].map(([id, stationDays]) => {
		const station = climateOf(model, id, stationDays);
		return {
			region: regionOf(id),
			at: project(station.longitude, station.latitude),
			...stationGap(station, dates)
		};
	});
	const codes = [...model.cells.keys()];
	const regions = Object.fromEntries(codes.map((code) => [code, areaGap(model.cells.get(code), gaps.filter((gap) => gap.region === code))]));
	const total = [...model.cells.values()].reduce((sum, list) => sum + list.length, 0);
	const weighted = (key, digits) => {
		if (codes.some((code) => regions[code][key] === null)) return null;
		return round(codes.reduce((sum, code) => sum + regions[code][key] * model.cells.get(code).length, 0) / total, digits);
	};
	return {
		year,
		from: dates[0],
		to: dates.at(-1),
		itn: dates.map((date) => {
			const value = indicator(date);
			return value === null ? null : round(value, 2);
		}),
		france: {
			temperature: weighted("temperature", 2),
			rain: weighted("rain", 1),
			stations: gaps.filter((gap) => gap.temperature !== null).length,
			rainStations: gaps.filter((gap) => gap.rain !== null).length
		},
		regions
	};
}
/** La source des chiffres, écrite dans le bilan. */
var SUMMARY_SOURCE = "Météo-France, données climatologiques de base quotidiennes (data.gouv.fr, Licence Ouverte 2.0) ; normales 1991-2020 de l'application";
/**
* Les années d'un bilan d'avant (la copie publiée, ou celle de l'application) ; une erreur s'il est illisible :
* le bilan refait ne doit pas perdre en silence les années que lui seul garde.
*/
function previousYears(previous) {
	const years = previous?.years;
	const readable = (year) => {
		const entry = year;
		return typeof entry?.year === "number" && Array.isArray(entry.itn) && typeof entry.france === "object";
	};
	if (!Array.isArray(years) || years.length === 0 || !years.every(readable)) throw new Error("bilan d'avant illisible : ses années finies seraient perdues");
	return years;
}
/**
* Le bilan : télécharge les relevés quotidiens les plus récents de chaque département (environ 35 Mo, gardés dans
* `cache` s'il est donné, pour les relancer), puis calcule l'indicateur et les régions. Ces fichiers ne couvrent
* que l'année en cours et la précédente, et passent à l'année suivante en janvier : le bilan d'avant (`previous`),
* s'il est donné, lui prête les années finies qu'ils n'ont plus. Rend le bilan et une ligne de compte rendu.
*/
async function summarize(inputs, cache, previous) {
	const model = summaryModel(inputs);
	const keep = keptStation(model);
	const days = /* @__PURE__ */ new Map();
	for (const [department, url] of await departmentFiles()) {
		const bytes = await cachedBytes(url, cache, `Q_${department}.csv.gz`);
		for (const [id, stationDays] of parseDailyFile(gunzipSync(bytes).toString("utf8"), keep)) days.set(id, stationDays);
		process.stdout.write(`${department} `);
	}
	console.log();
	const silent = ITN_STATIONS.filter((id) => (days.get(id)?.size ?? 0) === 0);
	if (silent.length > 0) console.warn(`sans relevés : ${silent.join(", ")}`);
	const indicator = indicatorWith(model, days);
	const allDates = [...new Set([...days.values()].flatMap((stationDays) => [...stationDays.keys()]))].sort();
	const lastYear = Number(allDates.at(-1).slice(0, 4));
	const firstYear = Math.max(Number(allDates[0].slice(0, 4)), lastYear - 1);
	const lastDay = [firstYear, lastYear].flatMap((year, index) => index === 1 && year === firstYear ? [] : datesOf(year, iso(allDates.at(-1)))).findLast((date) => indicator(date) !== null);
	if (!lastDay) throw new Error("aucun jour avec l'indicateur national");
	const years = [];
	for (let year = firstYear; year <= Number(lastDay.slice(0, 4)); year++) years.push(summaryYear(model, days, year, lastDay));
	const computed = {
		source: SUMMARY_SOURCE,
		built: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
		lastDay,
		itnStations: ITN_STATIONS.map((id) => model.rowOf.get(id)[1]),
		itnNormals: model.normals.map((value) => round(value, 2)),
		years
	};
	const data = previous === void 0 ? computed : withPastYears(computed, previousYears(previous));
	const kept = data.years.slice(0, data.years.length - years.length).map((year) => year.year);
	const latestYear = years.at(-1);
	const latestDates = datesOf(latestYear.year, lastDay);
	const itnGaps = latestYear.itn.flatMap((value, index) => value === null ? [] : [value - model.normals[dayOfYear(latestDates[index])]]);
	const itnGap = mean(itnGaps);
	const report = `Jusqu'au ${lastDay} : indicateur national ${itnGaps.length} jours, écart moyen ${itnGap >= 0 ? "+" : ""}${itnGap.toFixed(2)} °C ; France ${latestYear.france.temperature} °C, ${latestYear.france.rain} % ; ${days.size} stations` + (kept.length > 0 ? ` ; gardées du bilan d'avant : ${kept.join(", ")}` : "");
	const locate = (id) => {
		const row = model.rowOf.get(id);
		return row ? {
			name: row[1],
			latitude: row[2],
			longitude: row[3]
		} : null;
	};
	return {
		data,
		report,
		days,
		locate
	};
}
/** « 20261204 » → « 2026-12-04 ». */
function iso(date) {
	return `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
}
var MS_PER_DAY = 864e5;
/** « AMBERIEU », « 01089001 » → « Amberieu (01) », comme les noms des fiches climatologiques. */
function sunStationName(raw, id) {
	return `${raw.trim().replace(/_/g, " ").replace(/\s+/g, " ").toLocaleLowerCase("fr-FR").replace(/(^|[\s'(-])(\p{L})/gu, (_, before, letter) => before + letter.toLocaleUpperCase("fr-FR"))} (${id.slice(0, 2)})`;
}
/**
* Les stations d'un fichier « autres paramètres » qui ont mesuré l'insolation depuis le jour `since` (« AAAAMMJJ »),
* une valeur douteuse (code qualité 2) comptant comme manquante. `named` donne le nom de la fiche s'il y en a une.
*/
function parseSunFile(text, since, named = () => null) {
	const lines = text.split(/\r?\n/);
	const head = (lines[0] ?? "").trim().split(";");
	const at = (name) => {
		const index = head.indexOf(name);
		if (index < 0) throw new Error(`colonne ${name} absente du fichier des autres paramètres`);
		return index;
	};
	const [id, name, latitude, longitude, date, inst, quality] = [
		"NUM_POSTE",
		"NOM_USUEL",
		"LAT",
		"LON",
		"AAAAMMJJ",
		"INST",
		"QINST"
	].map(at);
	const stations = /* @__PURE__ */ new Map();
	for (const line of lines.slice(1)) {
		const cells = line.split(";");
		const day = cells[date] ?? "";
		const value = cells[inst]?.trim() ?? "";
		if (day < since || value === "" || cells[quality] === "2") continue;
		const station = cells[id];
		let entry = stations.get(station);
		if (!entry) {
			entry = {
				place: {
					name: named(station) ?? sunStationName(cells[name] ?? station, station),
					latitude: Number(cells[latitude]),
					longitude: Number(cells[longitude])
				},
				minutes: /* @__PURE__ */ new Map()
			};
			stations.set(station, entry);
		}
		entry.minutes.set(day, Number(value));
	}
	return [...stations].map(([station, { place, minutes }]) => ({
		id: station,
		...place,
		minutes
	}));
}
/**
* Les stations qui mesurent l'insolation, de tous les départements de la métropole et de la Corse (environ
* 17 Mo à télécharger, gardés dans `cache` s'il est donné), depuis le jour `since`.
*/
async function sunStations(since, cache, named) {
	const stations = [];
	for (const [department, url] of await departmentFiles(void 0, "autres-parametres")) {
		const bytes = await cachedBytes(url, cache, `A_${department}.csv.gz`);
		stations.push(...parseSunFile(gunzipSync(bytes).toString("utf8"), since, named));
	}
	return stations;
}
/** La distance de deux points, en km (assez juste à ces distances). */
function distanceKm(a, b) {
	const radians = Math.PI / 180;
	const x = (b.longitude - a.longitude) * radians * Math.cos((a.latitude + b.latitude) / 2 * radians);
	const y = (b.latitude - a.latitude) * radians;
	return 6371 * Math.hypot(x, y);
}
/** La station qui mesure le soleil la plus proche de `place`, à SUN_MAX_KM au plus, ou null. */
function nearestSunStation(place, stations) {
	let best = null;
	let bestKm = 50;
	for (const station of stations) {
		const km = distanceKm(place, station);
		if (km <= bestKm) {
			best = station;
			bestKm = km;
		}
	}
	return best;
}
/**
* Les relevés de chaque station sur les `count` jours qui finissent au dernier jour des fichiers, dans l'ordre des
* indicatifs ; une station sans aucune mesure sur la période (fermée) n'en a pas. Avec `sun`, chacune a aussi les
* minutes de soleil de la station la plus proche qui les mesure, si elle en a sur la période.
*/
function stationReadings(days, count = 370, sun = null) {
	let last = "";
	for (const stationDays of days.values()) for (const date of stationDays.keys()) if (date > last) last = date;
	if (last === "") return [];
	const end = Date.UTC(Number(last.slice(0, 4)), Number(last.slice(4, 6)) - 1, Number(last.slice(6, 8)));
	const dates = Array.from({ length: count }, (_, index) => (/* @__PURE__ */ new Date(end - (count - 1 - index) * MS_PER_DAY)).toISOString().slice(0, 10));
	const keys = dates.map((date) => date.replaceAll("-", ""));
	const sunny = sun ? sun.stations.filter((station) => keys.some((key) => station.minutes.has(key))) : [];
	const readings = [];
	for (const [station, stationDays] of [...days].sort(([a], [b]) => a.localeCompare(b))) {
		const series = (name) => keys.map((key) => stationDays.get(key)?.[name] ?? null);
		const [tn, tx, rr] = [
			series("tn"),
			series("tx"),
			series("rr")
		];
		if (![
			tn,
			tx,
			rr
		].some((values) => values.some((value) => value !== null))) continue;
		const entry = {
			station,
			from: dates[0],
			to: dates.at(-1),
			tn,
			tx,
			rr
		};
		const place = sun?.locate(station) ?? null;
		const near = place ? nearestSunStation(place, sunny) : null;
		readings.push(near ? {
			...entry,
			sun: {
				station: near.id,
				name: near.name,
				latitude: near.latitude,
				longitude: near.longitude,
				minutes: keys.map((key) => near.minutes.get(key) ?? null)
			}
		} : entry);
	}
	return readings;
}
/** Écrit un fichier par station dans `dir` ; rend leur nombre et leur poids total, en octets. */
function writeStationReadings(readings, dir) {
	mkdirSync(dir, { recursive: true });
	let bytes = 0;
	for (const entry of readings) {
		const text = `${JSON.stringify(entry)}\n`;
		writeFileSync(join(dir, `${entry.station}.json`), text);
		bytes += Buffer.byteLength(text);
	}
	return {
		files: readings.length,
		bytes
	};
}
// scripts/france-kit.ts
/**
* Le point d'entrée du kit de la tâche quotidienne : le même calcul que npm run france:summary, mais avec des
* entrées données en fichier, pour tourner hors de ce dépôt. npm run france:kit l'assemble en un seul fichier
* JavaScript, sans dépendance, pour le dépôt public. `--previous` donne la copie publiée jusque-là, dont le bilan
* garde les années finies ; `--readings` écrit aussi les relevés de chaque station, avec le soleil de la plus proche
* qui le mesure (station-readings.ts) :
*
*   node outil/bilan-france.mjs --inputs outil/entrees.json --out bilan.json [--previous publie.json]
*     [--readings dossier] [--cache dir]
*/
var inputs = cliOption("inputs");
var out = cliOption("out");
if (!inputs || !out) {
	console.error("usage : node bilan-france.mjs --inputs entrees.json --out bilan.json [--previous publie.json] [--readings dossier] [--cache dir]");
	process.exit(2);
}
var previous = cliOption("previous");
var cache = cliOption("cache");
var { data, report, days, locate } = await summarize(JSON.parse(readFileSync(inputs, "utf8")), cache, previous === void 0 ? void 0 : JSON.parse(readFileSync(previous, "utf8")));
writeFileSync(out, `${JSON.stringify(data)}\n`);
console.log(`${report} ; écrit dans ${out}.`);
var readingsDir = cliOption("readings");
if (readingsDir) {
	const stations = await sunStations((/* @__PURE__ */ new Date(Date.now() - 32832e6)).toISOString().slice(0, 10).replaceAll("-", ""), cache, (id) => locate(id)?.name ?? null);
	const readings = stationReadings(days, 370, {
		stations,
		locate
	});
	const { files, bytes } = writeStationReadings(readings, readingsDir);
	const withSun = readings.filter((entry) => entry.sun).length;
	console.log(`Relevés de ${files} stations, du ${readings[0]?.from} au ${readings[0]?.to}, ${Math.round(bytes / 1024)} Ko, écrits dans ${readingsDir} ; soleil de ${stations.length} stations, donné à ${withSun}.`);
}
export {};
