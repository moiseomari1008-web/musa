export function computeNextUnitCode(existingCodes: string[], unitKind: string): string {
  const kind = (unitKind || 'chambre').toLowerCase();
  let prefix = 'CH';
  let baseNumber = 100;

  if (kind === 'suite') {
    prefix = 'STE';
    baseNumber = 100;
  } else if (kind === 'appartement') {
    prefix = 'APT';
    baseNumber = 200;
  } else if (kind === 'penthouse') {
    prefix = 'PH';
    baseNumber = 300;
  }

  const pattern = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  let maxNum = baseNumber;

  for (const raw of existingCodes) {
    const match = pattern.exec(String(raw || '').trim());
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }

  return `${prefix}-${maxNum + 1}`;
}

export function computeNextTableNumber(existingNumbers: string[]): string {
  const pattern = /^T-(\d+)$/i;
  let maxNum = 0;

  for (const raw of existingNumbers) {
    const match = pattern.exec(String(raw || '').trim());
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }

  return `T-${String(maxNum + 1).padStart(2, '0')}`;
}

export function computeNextPrefixedCode(
  existingCodes: string[],
  prefix: string,
  padLength = 4,
  minBase = 0
): string {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^${escaped}(\\d+)$`, 'i');
  let maxNum = minBase;

  for (const raw of existingCodes) {
    const match = pattern.exec(String(raw || '').trim());
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }

  return `${prefix}${String(maxNum + 1).padStart(padLength, '0')}`;
}
