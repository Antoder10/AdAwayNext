export interface SemverTuple {
  major: number;
  minor: number;
  patch: number;
}

export interface ResolveReleaseVersionInput {
  inputVersionName?: string;
  runNumber: number;
  runAttempt?: number;
  githubRef?: string;
  existingTags?: string[];
  baseMajor?: number;
  baseMinor?: number;
}

export interface ResolvedReleaseVersion {
  versionName: string;
  versionCode: number;
  releaseTag: string;
  apkTitle: string;
}

const VALID_VERSION_INPUT_RE = /^[vV]?[0-9A-Za-z._-]{1,32}$/;
const VALID_TAG_VERSION_RE = /^[0-9A-Za-z._-]{1,32}$/;

export function parseSemverTag(raw: string): SemverTuple | null {
  const clean = raw.trim().replace(/^[vV]/, '');
  const match = clean.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return null;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  // Ignore date-based tags (e.g. v2026.1.1) or out-of-range tuples so versionCode stays safe.
  if (major >= 100 || minor >= 100 || patch >= 10000) return null;
  return { major, minor, patch };
}

export function semverToVersionCode(sv: SemverTuple): number {
  return sv.major * 100000 + sv.minor * 10000 + sv.patch;
}

export function compareSemver(a: SemverTuple, b: SemverTuple): number {
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;
  return a.patch - b.patch;
}

/**
 * Computes a strictly monotonic Android versionCode, SemVer versionName, GitHub Release tag,
 * and APK filename across pushes, re-runs (runAttempt > 1), manual dispatches, and v* tags.
 * Always advances above any previously published tag (e.g. legacy v7.2.x or v1.0.x) so
 * updater apps like GithubDock / Obtainium reliably detect every new release.
 */
export function resolveReleaseVersion(input: ResolveReleaseVersionInput): ResolvedReleaseVersion {
  const baseMajor = input.baseMajor ?? 7;
  const baseMinor = input.baseMinor ?? 3;
  const baseFloorCode = baseMajor * 100000 + baseMinor * 10000;

  const rawInput = (input.inputVersionName ?? '').trim();
  const runNumber = Math.max(1, Math.floor(input.runNumber || 1));
  const runAttempt = Math.max(1, Math.floor(input.runAttempt || 1));
  const fullRef = (input.githubRef ?? '').trim();
  const existingTags = (input.existingTags ?? []).map((t) => t.trim()).filter(Boolean);

  const tagSet = new Set(existingTags.map((t) => t.toLowerCase()));
  let highest: SemverTuple = { major: baseMajor, minor: baseMinor, patch: 0 };
  let maxExistingCode = baseFloorCode;

  for (const tag of existingTags) {
    const sv = parseSemverTag(tag);
    if (!sv) continue;
    if (compareSemver(sv, highest) > 0) {
      highest = sv;
    }
    const code = semverToVersionCode(sv);
    if (code > maxExistingCode) {
      maxExistingCode = code;
    }
  }

  let versionName = '';
  let versionCode = 0;

  if (rawInput) {
    if (!VALID_VERSION_INPUT_RE.test(rawInput)) {
      throw new Error('Nome versione non valido: ammessi solo caratteri alfanumerici, punti, trattini e underscore.');
    }
    versionName = rawInput.replace(/^[vV]/, '');
    const parsed = parseSemverTag(versionName);
    const candidate = parsed ? semverToVersionCode(parsed) : baseFloorCode + runNumber * 10 + (runAttempt - 1);
    versionCode = Math.max(candidate, maxExistingCode + 1, baseFloorCode + runNumber);
  } else if (fullRef.startsWith('refs/tags/v') || fullRef.startsWith('refs/tags/V')) {
    versionName = fullRef.replace(/^refs\/tags\/[vV]/, '');
    if (!VALID_TAG_VERSION_RE.test(versionName)) {
      throw new Error('Tag versione non valido.');
    }
    const parsed = parseSemverTag(versionName);
    const candidate = parsed ? semverToVersionCode(parsed) : baseFloorCode + runNumber * 10 + (runAttempt - 1);
    versionCode = Math.max(candidate, baseFloorCode + runNumber);
  } else {
    const major = highest.major;
    const minor = highest.minor;
    let patch = Math.max(runNumber, highest.patch + 1);
    while (tagSet.has(`v${major}.${minor}.${patch}`.toLowerCase())) {
      patch += 1;
    }
    versionName = `${major}.${minor}.${patch}`;
    versionCode = Math.max(
      semverToVersionCode({ major, minor, patch }),
      maxExistingCode + 1,
      baseFloorCode + runNumber
    );
  }

  const releaseTag = `v${versionName}`;
  const apkTitle = `NextShield-${releaseTag}.apk`;
  return { versionName, versionCode, releaseTag, apkTitle };
}
