import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'dist', 'pinets-cli.min.cjs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pinets-cli-'));

const candles = Array.from({ length: 5 }, (_, i) => ({
    openTime: 1700000000000 + i * 60000,
    open: 1 + i,
    high: 2 + i,
    low: i,
    close: 1.5 + i,
    volume: 10 + i,
    closeTime: 1700000059999 + i * 60000,
}));

function write(name, content) {
    const file = path.join(dir, name);
    fs.writeFileSync(file, content);
    return file;
}

function run(args) {
    const out = execFileSync(process.execPath, [cli, 'run', ...args, '-q'], { encoding: 'utf-8' });
    return JSON.parse(out).plots;
}

before(() => {
    execFileSync('npm', ['run', 'build'], { cwd: root, stdio: 'ignore' });
});

test('--data passes --timeframe through to timeframe.*', () => {
    const data = write('five_bars.json', JSON.stringify(candles));
    const script = write('tf.pine', [
        '//@version=6',
        'indicator("tf")',
        'plot(timeframe.isminutes ? 1 : 0, "isminutes")',
        'plot(str.length(timeframe.period), "period_len")',
    ].join('\n'));
    const plots = run([script, '--data', data, '--timeframe', '1', '--candles', '5']);
    assert.equal(plots.isminutes.data[0].value, 1);
    assert.equal(plots.period_len.data[0].value, 1);
});

test('--data defines syminfo, using the file name as ticker', () => {
    const data = write('five_bars.json', JSON.stringify(candles));
    const script = write('sym.pine', [
        '//@version=6',
        'indicator("sym")',
        'plot(syminfo.prefix == "" ? 1 : 0, "empty_prefix")',
        'plot(syminfo.ticker == "five_bars" ? 1 : 0, "file_ticker")',
    ].join('\n'));
    const plots = run([script, '--data', data, '--candles', '5']);
    assert.equal(plots.empty_prefix.data[0].value, 1);
    assert.equal(plots.file_ticker.data[0].value, 1);
});

test('--data uses --symbol as the syminfo ticker when given', () => {
    const data = write('five_bars.json', JSON.stringify(candles));
    const script = write('sym2.pine', [
        '//@version=6',
        'indicator("sym2")',
        'plot(syminfo.ticker == "BTCUSDT" ? 1 : 0, "symbol_ticker")',
    ].join('\n'));
    const plots = run([script, '--data', data, '--symbol', 'btcusdt', '--candles', '5']);
    assert.equal(plots.symbol_ticker.data[0].value, 1);
});
