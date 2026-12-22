'use strict';
// Source boundary only; actual on-device renderer failure is tested separately.
const assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('native/android/MainActivity.java','utf8');
const installer=fs.readFileSync('scripts/install-android.mjs','utf8');
assert.match(installer,/copyFileSync\(path\.join\(base,'native\/android\/MainActivity\.java'\)/);
assert.ok(source.indexOf('bridgeBuilder.addWebViewListener')<source.indexOf('super.onCreate(savedInstanceState)'));
assert.match(source,/rendererGone\(view\);\s*return true;/);
const recovery=source.slice(source.indexOf('private void rendererGone'));
assert.match(recovery,/if \(recovering\) return/);
for(const code of ['IncomeAgentPlugin.stopTest(this)','IncomeRideWidget.clear(this)','setIntent(new Intent(this, MainActivity.class))','bridge = null','view.destroy()'])assert.ok(recovery.includes(code),code);
assert.ok(recovery.indexOf('bridge = null')<recovery.indexOf('view.destroy()'));
assert.match(recovery,/saved local records have not been erased/i);
assert.match(recovery,/retry\.setOnClickListener\(v -> recreate\(\)\)/);
assert.doesNotMatch(recovery,/clearCache|clearHistory|WebStorage|deleteAllData|postDelayed|acceptOffer/);
assert.match(source,/setIntent\(recovering \? new Intent\(this, MainActivity\.class\) : intent\)/);
console.log('PASS renderer death source gate, stop listener and widget, discard share, detach invalid renderer, preserve ledger, explicit retry; runtime pending');
