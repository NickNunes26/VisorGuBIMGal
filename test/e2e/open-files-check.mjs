// Opening and dropping every kind of file, the tool that stays open when an element is selected, and the budget
// made from the model, also from the window of the budget.
// Usage: node open-files-check.mjs <gpu|gl2|none> <baseUrl> <outDir>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, connect, sleep, applyMode } from './cdp.mjs';

const [mode = 'gpu', base = 'http://127.0.0.1:5173/', outDir = './out'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../fixtures/generated');
const fixture = (name) => path.join(FIXTURES, name);
const MSP = `<?xml version="1.0" encoding="UTF-8"?>
<Project xmlns="http://schemas.microsoft.com/project"><Name>Obra MSP</Name><StartDate>2027-02-01T08:00:00</StartDate><Tasks>
<Task><UID>1</UID><ID>1</ID><Name>Zanjas de prueba</Name><OutlineLevel>1</OutlineLevel><Start>2027-02-01T08:00:00</Start><Finish>2027-02-05T17:00:00</Finish><Duration>PT40H0M0S</Duration></Task>
</Tasks></Project>`;
const LANDXML = `<?xml version="1.0"?><LandXML xmlns="http://www.landxml.org/schema/LandXML-1.2" version="1.2"><Units><Metric linearUnit="meter" areaUnit="squareMeter" volumeUnit="cubicMeter"/></Units>
<Alignments><Alignment name="Eje de prueba" length="100" staStart="0"><CoordGeom><Line length="100"><Start>0 0</Start><End>0 100</End></Line></CoordGeom></Alignment></Alignments></LandXML>`;

const results = [];
const check = (id, ok, detail) => {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${JSON.stringify(detail)}`);
};
const port = 9650 + ({ gpu: 1, gl2: 2, none: 3 }[mode] ?? 9);
const { proc, wsUrl } = await launch({ port, profileDir: path.resolve(outDir, `profile-open-${mode}`) });
const errors = [];
const q = (id) => `[data-testid="${id}"]`;
const has = (id) => `!!document.querySelector('${q(id)}')`;

async function page(url) {
  const cdp = await connect(url);
  cdp.on('Runtime.exceptionThrown', (p) => errors.push(p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text));
  cdp.on('Runtime.consoleAPICalled', (p) => p.type === 'error' && errors.push(p.args.map((a) => a.value ?? a.description).join(' ')));
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  const ev = cdp.evaluate;
  return {
    cdp, ev,
    async waitFor(expr, timeout = 20000) {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        try {
          const v = await ev(expr);
          if (v) return v;
        } catch {}
        await sleep(100);
      }
      throw new Error('timeout ' + expr);
    },
    press: (id) => cdp.send('Runtime.evaluate', { expression: `document.querySelector('${q(id)}').click()`, userGesture: true }),
    text: (id) => ev(`document.querySelector('${q(id)}')?.textContent ?? null`),
    async setFile(selector, file) {
      const { root } = await cdp.send('DOM.getDocument');
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
      await cdp.send('DOM.setFileInputFiles', { nodeId, files: [file] });
    },
    async shot(name) {
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(path.join(outDir, `open-${mode}-${name}.png`), Buffer.from(data, 'base64'));
    }
  };
}
async function popup(view) {
  for (let i = 0; i < 100; i++) {
    const found = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page' && t.url.includes(`view=${view}`));
    if (found) return page(found.webSocketDebuggerUrl);
    await sleep(100);
  }
  throw new Error(`no ${view} window`);
}

let main;
try {
  main = await page(wsUrl);
  await applyMode(main.cdp.send, mode);
  await main.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  const { ev, waitFor, press } = main;
  const store = (file, name, expr) => `(async () => { const s = (await import('/src/ui/stores/${file}.ts')).${name}.getState(); return ${expr}; })()`;
  const plan = (expr) => store('schedule4dStore', 'schedule4dStore', expr);
  const shell = (expr) => store('workspaceStore', 'workspaceStore', expr);
  const drop = (files) => ev(`(() => {
    const data = new DataTransfer();
    for (const [name, text] of ${JSON.stringify(files)}) data.items.add(new File([text], name));
    document.querySelector('.canvas-container').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }));
    return true;
  })()`);

  await main.cdp.send('Page.navigate', { url: base });
  await waitFor(`!!window.__gubim_dev__ && ${has('plan-file-input')}`);
  await main.shot('start');

  // --- Plans
  await drop([['obra.xml', MSP]]);
  await waitFor(`${has('gantt-workspace')} && document.body.textContent.includes('Zanjas de prueba')`);
  check('OF1 a plan of MS Project dropped on the viewer opens in the planner', await ev(plan(`s.schedule.steps.length === 1`)), { status: await main.text('status-pill') });

  await drop([['eje.xml', LANDXML]]);
  await waitFor(store('alignmentStore', 'alignmentStore', 's.entries.length === 1'));
  check('OF2 an alignment in another .xml is still an alignment, and the plan stays', await ev(plan(`s.schedule.steps[0].name === 'Zanjas de prueba'`)), {});

  await drop([['requisitos.ids', '<ids/>'], ['otro.xml', '<otro/>']]);
  const said = await waitFor(`/requisitos\\.ids, otro\\.xml/.test(document.querySelector('${q('status-pill')}')?.textContent) && document.querySelector('${q('status-pill')}').textContent`);
  check('OF3 what the viewer does not open is said by its name', /^No se puede abrir/.test(said), { said });

  await ev(`document.querySelector('.open-split-toggle').click(); true`);
  const items = await ev(`[...document.querySelectorAll('.open-split-item')].map((e) => e.textContent)`);
  await main.shot('menu');
  await ev(`document.querySelector('.open-split-toggle').click(); true`);
  await main.setFile(q('plan-file-input'), fixture('building-5d.plan.json'));
  await waitFor(plan(`s.schedule.project_name === 'Edificio 5D de prueba'`));
  check('OF4 «Abrir» has the four kinds of file, and opens a plan', items.length === 4 && items.some((i) => /Planificación.*\.xer/.test(i)), { items });

  await drop([['malo.json', '{"a":1}']]);
  await waitFor(plan(`!!s.importReport?.error`));
  check('OF5 a file that is not a plan says so, and the plan stays', await ev(plan(`s.schedule.project_name === 'Edificio 5D de prueba'`)), { error: await ev(plan('s.importReport.error')) });

  // --- Budget, without a model and with one
  await press('open-budget');
  await waitFor(has('budget-empty'));
  const without = await ev(`(() => { const b = document.querySelector('${q('budget-from-model')}'); return [b.disabled, b.title]; })()`);
  const big = await ev(`document.querySelector('${q('budget-maximise')}').title`);
  check('OF6 the button that enlarges the budget speaks of the budget', big === 'Maximizar el presupuesto', { big });

  await drop([['building-5d.ifc', readFileSync(fixture('building-5d.ifc'), 'utf8')]]);
  await waitFor(`document.body.textContent.includes('building-5d.ifc') && !document.querySelector('${q('budget-from-model')}').disabled`, 40000);
  check('OF7 without a model the budget cannot come from it, and the button says why', without[0] && /IFC/.test(without[1]), { without });
  const cut = await ev(`(() => { const box = document.querySelector('${q('budget-empty')}').getBoundingClientRect(); return [...document.querySelectorAll('${q('budget-empty')} button')].filter((b) => b.getBoundingClientRect().bottom > Math.min(box.bottom, innerHeight)).map((b) => b.textContent); })()`);
  check('OF7b the ways to start a budget are all in sight', cut.length === 0, { cut });
  await main.shot('budget');

  await press('budget-maximise');
  await press('budget-from-model');
  await waitFor(has('budget-rules-dialog'));
  const onTop = await ev(`(() => { const d = document.querySelector('${q('budget-rules-dialog')}'); const r = d.getBoundingClientRect(); return d.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height - 20)); })()`);
  check('OF8 the rules open over the budget, enlarged too', onTop, { onTop });
  await main.shot('rules');
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); true`);
  await waitFor(`!${has('budget-rules-dialog')}`);
  await press('budget-maximise');
  await press('budget-close');

  // --- The tool stays
  await ev(`(async () => { (await import('/src/ui/stores/workspaceStore.ts')).workspaceStore.setLeftTab('tree'); return true; })()`);
  await waitFor(`!!document.querySelector('.panel-body span[title="building-5d.ifc"]')`);
  const ROWS = `[...document.querySelectorAll('${q('tree-element')}')]`;
  for (let i = 0; i < 8 && !(await ev(`${ROWS}.length > 1`)); i++) {
    await ev(`(i => { const rows = [document.querySelector('.panel-body span[title="building-5d.ifc"]'), ...document.querySelectorAll('.tree-spatial-row')]; rows[i === 0 ? 0 : rows.length - 1].click(); return true; })(${i})`);
    await sleep(300);
  }
  let row = 0;
  const pick = async () => {
    const at = row++ % 2;
    await ev(`(async () => { (await import('/src/ui/stores/selectionStore.ts')).selectionStore.setSelectedElement(null); return true; })()`);
    await ev(`${ROWS}[${at}].click(); true`);
    await waitFor(store('selectionStore', 'selectionStore', '!!s.selectedElement'));
    await sleep(100);
    return ev(shell('[s.rightTab, s.rightDrawerOpen]'));
  };
  const kept = {};
  for (const tab of ['schedule4d', 'qto', 'dxf', 'ids', 'bcf', 'props']) {
    await press(`tab-${tab}`);
    kept[tab] = await pick();
  }
  check('OF9 selecting an element leaves open the tool that was', Object.entries(kept).every(([tab, [now, open]]) => now === tab && open), kept);
  await press('tab-qto');
  await press('toggle-right-drawer');
  const closed = await pick();
  check('OF10 with the panel closed, selecting brings Propiedades', String(closed) === 'props,true', { closed });

  // --- From the window of the budget
  await press('open-budget');
  await waitFor(has('budget-detach'));
  await press('budget-detach');
  const win = await popup('budget');
  await win.waitFor(`${has('budget-from-model')} && !document.querySelector('${q('budget-from-model')}').disabled`);
  await win.press('budget-from-model');
  await waitFor(has('budget-rules-dialog'));
  await win.waitFor(has('budget-place-notice'));
  check('OF11 asked for in the window of the budget, the rules open in the viewer, and the window says so', true, { notice: await win.text('budget-place-notice'), viewerInFront: await ev('document.hasFocus()') });
  await win.shot('window');
  await waitFor(`!/Leyendo/.test(document.querySelector('${q('budget-rules-dialog')} [role="status"]')?.textContent ?? '')`);
  await press('rules-add-btn');
  await waitFor(`!document.querySelector('${q('rules-create-budget')}').disabled`);
  await press('rules-create-budget');
  await win.waitFor(has('budget-totals'));
  check('OF12 the budget made from the model comes to that window', !(await ev(has('budget-rules-dialog'))) && !(await ev(has('gantt-dock'))), {});

  await win.press('budget-tools');
  await win.waitFor(has('budget-from-model'));
  await win.press('budget-from-model');
  await waitFor(has('budget-rules-dialog'));
  check('OF13 with a budget open, the rules are in its tools', true, {});

  check('OF14 no errors in the console', errors.length === 0, errors.slice(0, 5));
} catch (err) {
  await main?.shot('failed').catch(() => {});
  check('HARNESS', false, { error: String(err), errors: errors.slice(0, 5) });
} finally {
  try { main?.cdp.close(); } catch {}
  try { proc.kill(); } catch {}
}
process.exit(results.every(Boolean) ? 0 : 1);
