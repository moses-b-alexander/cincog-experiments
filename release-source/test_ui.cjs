/* Semantic interaction checks without a browser; not a rendering/accessibility audit. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = process.argv[2];
if (!root) throw new Error('Pass the built site directory.');
class Element {
  constructor(tag = 'div') { this.tag = tag; this.children = []; this.attrs = {}; this.handlers = {}; this.style = {}; this._text = ''; this.hidden = false; }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(' '); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this._text = ''; this.children = children; }
  setAttribute(k,v) { this.attrs[k] = v; }
  addEventListener(k,v) { this.handlers[k] = v; }
  click() { if (!this.disabled) this.handlers.click?.({target:this}); }
}
const html = fs.readFileSync(path.join(root, 'archive.html'), 'utf8');
const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const redirect = home.match(/<script>([\s\S]*?)<\/script>/)[1];
for (const [hash, query, expected] of [
  ['', '', undefined],
  ['#executive-summary', '', undefined],
  ['#planned-cases', '', undefined],
  ['', '?utm_source=portfolio', undefined],
  ['', '?bank=parity_default&word=earnings', 'missing-letters/word-graphs.html?bank=parity_default&word=earnings'],
  ['#observed', '', 'archive.html#observed'],
  ['#decision', '', 'archive.html#decision']
]) {
  let destination;
  vm.runInNewContext(redirect, {location:{hash, search:query, replace:url => { destination=url; }}});
  assert.equal(destination, expected);
}
const graphRedirect = fs.readFileSync(path.join(root, 'word-graphs.html'), 'utf8');
assert.match(graphRedirect, /<title>Missing Letter Probabilities<\/title>/);
const oldGraph = graphRedirect.match(/<script>([\s\S]*?)<\/script>/)[1];
for (const [hash,search,target] of [
  ['', '', 'missing-letters/word-graphs.html'],
  ['#explore','?bank=parity_default&word=earnings','missing-letters/word-graphs.html?bank=parity_default&word=earnings#explore'],
  ['#observed','','archive.html#observed'],
  ['#suite-pairs','','archive.html#suite-pairs']
]) {
  let result;
  vm.runInNewContext(oldGraph,{location:{search,hash,replace:value=>{result=value;}}});
  assert.equal(result,target);
}
const wordGraphs = fs.readFileSync(path.join(root,'missing-letters','word-graphs.html'),'utf8');
assert.match(wordGraphs,/id="network"/);
assert.doesNotMatch(wordGraphs,/id="bank-choice"/);
assert.match(wordGraphs,/src="shell\.js[^"]*"/);
assert.doesNotMatch(wordGraphs,/id="observed"|href="(?:\.\.\/)?archive\.html"/);
const portfolioRoot = 'https://moses-b-alexander.github.io/';
const gamePages = ['missing-letters/index.html', 'missing-letters/cases.html', 'missing-letters/word-graphs.html', 'missing-letters/methods.html'];
const pages = ['index.html', 'archive.html', 'methods.html', 'pilot/index.html', ...gamePages];
assert.doesNotMatch(home, /<script[^>]+src="[^"]*(banks|graphs|observed|observations)\.js/);
for (const page of pages) {
  const body = fs.readFileSync(path.join(root, page), 'utf8');
  const masthead = body.match(/<header class="global-header">([\s\S]*?)<\/header>/)[1];
  const globalNav = masthead.match(/<nav[^>]*aria-label="Main navigation"[^>]*>(.*?)<\/nav>/s)[1];
  const globalLinks = [...globalNav.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)];
  const gameRoute = gamePages.includes(page);
  const gameHome = path.posix.relative(path.posix.dirname(page), 'missing-letters/index.html');
  assert.deepEqual(globalLinks.map(m => [m[2], m[1]]), [
    ['Home', portfolioRoot], ['Air Pollution Forecasting', portfolioRoot + 'projects/doctoral-thesis/'],
    ['Football Play Generation', portfolioRoot + 'projects/football-play-generation/'],
    ['Missing Letter Probabilities', gameHome],
    ['Miscellaneous', portfolioRoot + 'miscellaneous/']
  ], page + ' has inconsistent site navigation');
  assert.equal(globalLinks.filter(m => m[0].includes('aria-current')).length, 1);
  const current = page === 'missing-letters/index.html' ? 'page' : 'location';
  assert.equal(body.match(/<head>[\s\S]*?<title>([^<]*)<\/title>/)[1], globalLinks[3][2], page + ' tab title must match its project');
  assert(globalLinks[3][0].includes('aria-current="' + current + '"'));
  assert.match(globalNav, /<button\b[^>]*aria-controls="project-links"[^>]*>Projects<\/button>/);
  for (const id of ['theme', 'font']) {
    assert(masthead.includes('id="' + id + '-control"') && masthead.includes('<select id="' + id + '"'), page + ' lacks ' + id);
  }
  if (gameRoute) {
    assert(body.includes('href="../index.html" aria-label="Cincog overview"'));
    const nav = body.match(/<nav aria-label="Missing Letters">([\s\S]*?)<\/nav>/)[1];
    assert.deepEqual([...nav.matchAll(/<a\b[^>]*>([^<]+)<\/a>/g)].map(m => m[1]), ['Recover word', 'Probability bench', 'Checkpoint atlas', 'Word graphs', 'Methods']);
  } else if (page !== 'index.html') {
    const nav = body.match(/<nav aria-label="Research pages">(.*?)<\/nav>/s)[1];
    assert.deepEqual([...nav.matchAll(/<a\b[^>]*>(.*?)<\/a>/g)].map(m => m[1]), ['Cincog overview', 'Word graphs', 'Observed decisions', 'Methods', 'Archive']);
  }
  for (const [,ref] of body.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^[a-z]+:/i.test(ref)) continue;
    const [base, anchor] = ref.split('#');
    const file = base.split('?')[0];
    const asset = file ? path.resolve(root, path.dirname(page), file) : path.resolve(root, page);
    assert(fs.existsSync(asset), page+' references missing '+ref);
    if (anchor) assert(fs.readFileSync(asset,'utf8').includes('id="'+anchor+'"'), page+' references missing anchor '+ref);
  }
}
const suiteRoot = path.join(root, 'suite');
const suiteData = JSON.parse(fs.readFileSync(path.join(suiteRoot, 'results.json')));
const coverage = JSON.parse(fs.readFileSync(path.join(suiteRoot, 'coverage.json')));
const suiteContext = {window:{}};
vm.runInNewContext(fs.readFileSync(path.join(suiteRoot, 'observations.js'), 'utf8'), suiteContext);
const embedded = structuredClone(suiteContext.window.C4_OBSERVATIONS);
for (const field of ['run_id','menus','outcomes','contrasts','diagnostics'])
  assert.deepEqual(embedded.results[field], suiteData[field], 'offline dataset differs: '+field);
assert.equal(embedded.coverage.run_id,coverage.run_id);
assert.deepEqual(embedded.coverage.failures,coverage.failures);
assert.deepEqual(embedded.coverage.attempts,coverage.attempts.map(({source_row,attempt,issued})=>({source_row,attempt,issued})));
assert.equal(coverage.overall.planned,1739);
assert.equal(coverage.overall.admitted, suiteData.outcomes.filter(r => Array.isArray(r.probabilities)).length);
assert.equal(new Set(suiteData.outcomes.map(r => r.canonical_sha256)).size,47);
const fullPanel = html.match(/<section class="suite-readout"[^>]*>([\s\S]*?)<\/section>/);
if (suiteData.run_id === 'full-47-native' && coverage.overall.pending === 0) {
  assert(fullPanel, 'terminal registered suite lacks full-roster readout');
  const rowById = new Map(suiteData.outcomes.map(row => [row.row,row]));
  const pairs = suiteData.contrasts.filter(c => c.contrast === 'shown_minus_hidden' && c.complete);
  const changed = pairs.filter(c => rowById.get(c.left_row).correct !== rowById.get(c.right_row).correct);
  const gained = changed.filter(c => rowById.get(c.left_row).correct).length;
  assert(fullPanel[1].includes(`Across ${pairs.length} matched checkpoint–word cases`));
  assert(fullPanel[1].includes(`changed ${gained} incorrect answers to correct ones and ${changed.length-gained} correct answers to incorrect ones`));
} else {
  assert.equal(fullPanel, null, 'full-panel readout leaked into a different or unfinished suite');
}
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length, new Set(ids).size, 'duplicate HTML IDs');
const elements = new Map(ids.map(id => [id, new Element()]));
const document = {createElement: tag => new Element(tag), getElementById: id => {
  assert(elements.has(id), 'missing HTML ID: ' + id); return elements.get(id);
}};
const window = {};
const context = vm.createContext({window, document, console});
vm.runInContext(fs.readFileSync(path.join(root, 'data.js'), 'utf8'), context);
const original = JSON.stringify(window.CINCOG_DATA);
const conditions = window.CINCOG_DATA.c4.comparison.conditions;
for (const [key, fragment] of [['p', 'base'], ['q', 'bsln']]) {
  const condition = conditions[key];
  assert.equal(condition.fragment, fragment);
  assert.equal(condition.active_rule_disclosed, false);
  assert.equal(window.CINCOG_DATA.c4.receiver[condition.receiver_arm].body.state.observation.fragment, fragment);
}
const methods = fs.readFileSync(path.join(root, 'methods.html'), 'utf8');
const pilot = JSON.parse(fs.readFileSync(path.join(root, 'pilot/results.json'), 'utf8'));
assert.equal(pilot.decisions.length, 45);
assert.equal(pilot.summary.length, 15);
for (const [arm, expected] of Object.entries({whole: 15, elide_second: 6, elide_first: 3})) {
  const decisions = pilot.decisions.filter(row => row.arm === arm);
  assert.equal(decisions.length, 15);
  assert.equal(decisions.filter(row => row.correct).length, expected);
  assert.equal(pilot.series.All[arm].target_cdf[0], expected / 15);
  assert.equal(pilot.series.All[arm].target_cdf[63], 1);
}
const graphs = JSON.parse(fs.readFileSync(path.join(root, 'banks.json'), 'utf8')).banks;
assert.equal(graphs.length, 6);
const graphContext = {window:{}};
vm.runInNewContext(fs.readFileSync(path.join(root, 'graph-data.js'), 'utf8'), graphContext);
const graphMenus = Array.from(graphContext.window.MISSING_LETTERS_GRAPH.banks);
assert.deepEqual(graphMenus.map(bank => bank.id), ['original', 'halves_default', 'parity_default', 'six32']);
assert.equal(new Set(graphMenus.map(bank => bank.family)).size, graphMenus.length);
assert(graphs.find(bank => bank.id === 'parity_default').words.includes('baseball'));
const expanded = graphs.find(bank => bank.id === 'six32');
assert.equal(new Set(expanded.words).size, 32);
assert.deepEqual(expanded.ideal_recovery, {hidden:51, shown:84, total:96});
assert(Math.abs(expanded.disclosure_bits - 0.881554068) < 1e-9);
const pilotContext = {window:{}};
vm.runInNewContext(fs.readFileSync(path.join(root,'pilot/results.js'),'utf8'), pilotContext);
const offline = JSON.parse(JSON.stringify(pilotContext.window.C4_PILOT));
assert.deepEqual(offline.bank,pilot.bank);
assert.deepEqual(offline.decisions,pilot.decisions);
// A future publication of the disclosed-rule page requires its own complete assets.
if (fs.existsSync(path.join(root, 'shown/index.html'))) {
  const disclosed = JSON.parse(fs.readFileSync(path.join(root, 'shown/results.json'), 'utf8'));
  const disclosedContext = {window:{}};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'shown/results.js'), 'utf8'), disclosedContext);
  assert.deepEqual(JSON.parse(JSON.stringify(disclosedContext.window.C4_SHOWN)), disclosed);
  assert.equal(disclosed.ordered_words.length, 64);
  assert(disclosed.decisions.length > 0);
  assert.equal(new Set(disclosed.decisions.map(row => row.digest)).size, disclosed.decisions.length);
  for (const row of disclosed.decisions) {
    assert.deepEqual(new Set(Object.keys(row.probabilities)), new Set(disclosed.ordered_words));
    assert.equal(row.choice_compatible, ['firewood', 'hardwood'].includes(row.choice));
    assert.equal(row.exact_recovery, row.choice === 'firewood');
  }
}
assert.match(html, /href="methods.html"/);
const roster = JSON.parse(fs.readFileSync(path.join(root, 'decision-checkpoints.json'),'utf8'));
assert.equal(roster.combined_model_host_limit_bytes, 16_000_000_000);
assert.equal(roster.combined_model_host_limit_operator, '<');
assert.equal(new Set(roster.checkpoints.map(row => row.manifest_sha256)).size,47);
const displayed = methods.match(/<ul class="checkpoint-list">([\s\S]*?)<\/ul>/)[1];
assert.deepEqual([...displayed.matchAll(/<code>([^<]+)<\/code>/g)].map(m => m[1]),roster.checkpoints.map(row => row.tag));
assert.match(methods, /strictly below 16 GB/);
assert.match(methods, /id="dark-palette"/);
vm.runInContext(fs.readFileSync(path.join(root, 'app.js'), 'utf8'), context);
const el = id => elements.get(id);
assert.match(el('agent-view').textContent, /Receiver C/);
assert.match(el('agent-view').textContent, /bsln/);
assert.match(el('agent-view').textContent, /baseball/);
assert.equal(el('host-view').hidden, true);
assert.equal(el('host-view').textContent, '');
assert.equal(el('probability-table').children.length, 64);
assert.equal(el('bank').children.length, 64);
assert.equal(window.CINCOG_DATA.c2, undefined);
assert.doesNotMatch(html, /\bC2\b/i);
const comparisonBefore = el('bars').textContent;
el('view-a').click();
assert.match(el('agent-view').textContent, /preceding recorded turn/);
assert.match(el('agent-view').textContent, /No clue/);
assert.match(el('agent-view').textContent, /baseline/);
assert.equal(el('bars').textContent, comparisonBefore, 'agent switch altered comparison');
assert.equal(el('host-view').hidden, true, 'agent switch revealed experimenter panel');
el('reveal').click();
assert.equal(el('host-view').hidden, false);
assert.match(el('host-view').textContent, /Exact recovery: false/);
assert.match(el('host-view').textContent, /−1/);
el('view-c').click();
assert.match(el('agent-view').textContent, /anchored decision/);
assert.equal(el('host-view').hidden, false, 'agent switch reset reveal preference');
el('reveal').click();
assert.equal(el('host-view').hidden, true);
el('filter').handlers.input({target:{value:'base'}});
assert.equal(el('probability-table').children.length, 3);
assert.match(el('filter-status').textContent, /still uses all 64/);
el('filter').handlers.input({target:{value:'<script>'}});
assert.equal(el('probability-table').children.length, 0);
for (const row of el('bars').children) {
  for (const track of row.children[1].children) {
    const percentage = Number.parseFloat(track.children[0].style.width);
    assert(percentage >= 0 && percentage <= 100, 'invalid shared scale');
  }
}
assert.equal(JSON.stringify(window.CINCOG_DATA), original, 'inspection mutated original data');
assert.equal(window.CINCOG_DATA.c4.anchor, 'C4/C/alternating');
// Start with a previously saved dark setting, then return to the system preference.
const systemMedia = 'screen and (prefers-color-scheme: dark)';
const palette = el('dark-palette');
const theme = el('theme');
const font = el('font');
const storage = new Map([['cincog-experiments.theme', 'dark']]);
const themeScript = fs.readFileSync(path.join(root, 'theme.js'), 'utf8');
const themeDocument = new Element();
themeDocument.getElementById = document.getElementById;
themeDocument.documentElement = {dataset: {}};
const projectToggle = el('project-toggle');
const projectGroup = new Element();
projectToggle.parentElement = projectGroup;
projectToggle.getAttribute = key => projectToggle.attrs[key];
projectToggle.focus = () => { themeDocument.activeElement = projectToggle; };
projectGroup.contains = element => element === projectToggle;
const appearanceWindow = new Element();
let afterPageShow;
appearanceWindow.setTimeout = callback => { afterPageShow = callback; };
function loadTheme(localStorage) {
  palette.media = systemMedia;
  theme.value = font.value = 'system';
  themeDocument.documentElement.dataset = {};
  vm.runInNewContext(themeScript, { document: themeDocument, window: appearanceWindow, localStorage });
  themeDocument.handlers.DOMContentLoaded();
}
loadTheme({
  getItem: key => storage.get(key),
  setItem: (key, value) => storage.set(key, value),
  removeItem: key => storage.delete(key)
});
assert.equal(projectToggle.hidden, false);
projectToggle.click();
assert.equal(projectToggle.getAttribute('aria-expanded'), 'true');
projectGroup.handlers.keydown({key:'Escape'});
assert.equal(projectToggle.getAttribute('aria-expanded'), 'false');
assert.equal(themeDocument.activeElement, projectToggle);
projectToggle.click();
themeDocument.handlers.click({target:theme});
assert.equal(projectToggle.getAttribute('aria-expanded'), 'false');
projectToggle.click();
projectGroup.handlers.focusout({relatedTarget:theme});
assert.equal(projectToggle.getAttribute('aria-expanded'), 'false');
assert.equal(palette.media, 'screen');
assert.equal(theme.value, 'dark');
theme.value = 'light';
theme.handlers.change();
assert.equal(palette.media, 'not all');
assert.equal(storage.get('cincog-experiments.theme'), 'light');
theme.value = 'system';
theme.handlers.change();
assert.equal(palette.media, systemMedia);
assert.equal(storage.size, 0);

font.value = 'serif';
font.handlers.change();
assert.equal(themeDocument.documentElement.dataset.font, 'serif');
assert.equal(storage.get('cincog-experiments.font'), 'serif');
storage.set('cincog-experiments.font', 'mono');
appearanceWindow.handlers.storage({key: 'cincog-experiments.font'});
assert.equal(font.value, 'mono');
assert.equal(themeDocument.documentElement.dataset.font, 'mono');
storage.clear();
appearanceWindow.handlers.pageshow({persisted: true});
// Browsers can restore the previous entry's form values after dispatching pageshow.
font.value = 'serif';
theme.value = 'light';
afterPageShow();
assert.equal(theme.value, 'system');
assert.equal(font.value, 'system');
assert.equal(themeDocument.documentElement.dataset.font, 'system');

// Browsers may disallow local storage for the offline copy.
loadTheme(undefined);
assert.equal(theme.value, 'system');
theme.value = 'dark';
theme.handlers.change();
assert.equal(palette.media, 'screen');
font.value = 'serif';
font.handlers.change();
assert.equal(themeDocument.documentElement.dataset.font, 'serif');
console.log('PASS: agent views, reveal, evidence, filtering, chart scale, portfolio links, and shared appearance preferences.');
