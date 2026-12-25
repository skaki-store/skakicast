// Writes latest.json, the file installed apps read to find a new version. It goes into the GitHub release next to the
// installers. Publishes nothing. Run it after a signed build:
//
//   node scripts/latest-json.mjs --notes "What changed, one item per line"
//
// The installers are checked against the public key in tauri.release.conf.json first, because apps refuse an update that
// is signed with another key or for another version.
import { createHash, createPublicKey, verify } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';

const root = join(import.meta.dirname, '..');

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return fail(`cannot read ${path}: ${error.message}`);
  }
}

// Tauri keys and signatures are minisign files, encoded once more as base64.
const minisignLines = text => Buffer.from(text.trim(), 'base64').toString('utf8').split(/\r?\n/);

function parsePublicKey(text) {
  const bytes = Buffer.from(minisignLines(text)[1] ?? '', 'base64');
  if (bytes.length !== 42) fail('the "pubkey" in tauri.release.conf.json is not a valid public key.');
  return {
    id: bytes.subarray(2, 10),
    key: createPublicKey({
      key: { kty: 'OKP', crv: 'Ed25519', x: bytes.subarray(10).toString('base64url') },
      format: 'jwk',
    }),
  };
}

/** Returns what is wrong with the signature, or undefined if the app will accept it. */
function signatureProblem(file, signatureText, publicKey, version) {
  const [, signatureLine = '', commentLine = '', globalLine = ''] = minisignLines(signatureText);
  const bytes = Buffer.from(signatureLine, 'base64');
  if (bytes.length !== 74 || bytes.toString('latin1', 0, 2) !== 'ED') return 'the .sig file is not a valid signature';
  if (!bytes.subarray(2, 10).equals(publicKey.id)) {
    return 'it was signed with a different key than the "pubkey" in tauri.release.conf.json';
  }

  const signature = bytes.subarray(10);
  const hash = createHash('blake2b512').update(readFileSync(file)).digest();
  if (!verify(null, hash, publicKey.key, signature)) return 'the installer changed after it was signed';

  const comment = commentLine.replace(/^trusted comment: /, '');
  const signed = Buffer.concat([signature, Buffer.from(comment)]);
  if (!verify(null, signed, publicKey.key, Buffer.from(globalLine, 'base64'))) return 'the .sig file was changed';

  const signedVersion = comment
    .split('\t')
    .find(field => field.startsWith('version:'))
    ?.slice('version:'.length);
  if (signedVersion !== version) return `it was signed as version ${signedVersion ?? '(none)'}, not ${version}`;
}

let options;
try {
  options = parseArgs({ options: { notes: { type: 'string' }, bundle: { type: 'string' } } }).values;
} catch (error) {
  fail(`${error.message}\nUsage: node scripts/latest-json.mjs [--notes "text"] [--bundle path/to/release/bundle]`);
}

const { version } = readJson(join(root, 'package.json'));
const { pubkey, endpoints } = readJson(join(root, 'src-tauri/tauri.release.conf.json')).plugins.updater;
const publicKey = parsePublicKey(pubkey);

const endpointEnd = '/releases/latest/download/latest.json';
const endpoint = endpoints.find(url => url.endsWith(endpointEnd));
if (!endpoint) fail(`no update address in tauri.release.conf.json ends with ${endpointEnd}`);
const tag = `v${version}`;
const downloads = `${endpoint.slice(0, -endpointEnd.length)}/releases/download/${tag}`;

const targetDir = process.env.CARGO_TARGET_DIR || join(root, 'src-tauri/target');
const bundle = options.bundle ?? join(targetDir, 'release/bundle');

// An app installed with the .msi must be updated with the .msi, or it would end up installed twice.
const installers = {
  'windows-x86_64-nsis': join(bundle, `nsis/SkakiCast_${version}_x64-setup.exe`),
  'windows-x86_64-msi': join(bundle, `msi/SkakiCast_${version}_x64_en-US.msi`),
};

const platforms = {};
for (const [target, file] of Object.entries(installers)) {
  if (!existsSync(file)) fail(`${file} is missing. Build version ${version} first.`);
  if (!existsSync(`${file}.sig`)) {
    fail(
      `${file}.sig is missing. Build with TAURI_SIGNING_PRIVATE_KEY and --config src-tauri/tauri.release.conf.json.`,
    );
  }
  const signature = readFileSync(`${file}.sig`, 'utf8').trim();
  const problem = signatureProblem(file, signature, publicKey, version);
  if (problem) fail(`${basename(file)}: ${problem}.`);
  platforms[target] = { signature, url: `${downloads}/${basename(file)}` };
}

const output = join(bundle, 'latest.json');
const manifest = { version, notes: options.notes, pub_date: new Date().toISOString(), platforms };
writeFileSync(output, `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`Signatures are valid. Attach these files to the GitHub release with the tag ${tag}:\n`);
for (const file of [...Object.values(installers), output]) console.log(`  ${file}`);
