import fs from 'fs';
import path from 'path';

/**
 * Guards the TurboModule spec React Native's codegen reads.
 *
 * A TypeScript index signature in the spec used to break iOS builds with
 * "TSIndexSignature is not a supported object literal type" during codegen,
 * so the metadata argument has to stay on `UnsafeObject`.
 */
const root = path.join(__dirname, '..');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const specDir = path.join(root, packageJson.codegenConfig.jsSrcsDir);

/** Spec files are the ones codegen reads: `Native*.ts` in jsSrcsDir. */
function specFiles(): string[] {
  return fs
    .readdirSync(specDir)
    .filter((f) => f.startsWith('Native') && f.endsWith('.ts'))
    .map((f) => path.join(specDir, f));
}

describe('codegenConfig', () => {
  it('points at a directory that exists', () => {
    expect(fs.statSync(specDir).isDirectory()).toBe(true);
  });

  it('declares a module codegen type', () => {
    expect(packageJson.codegenConfig.type).toBe('modules');
    expect(packageJson.codegenConfig.name).toBeTruthy();
  });

  it('contains at least one TurboModule spec', () => {
    expect(specFiles()).not.toHaveLength(0);
  });
});

describe('TurboModule spec', () => {
  it.each(specFiles().map((f) => [path.basename(f), f]))(
    '%s uses no TypeScript index signature',
    (_name, file) => {
      const source = fs.readFileSync(file, 'utf8');
      // Strip comments: the file documents this very constraint in prose.
      const code = source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');

      expect(code).not.toMatch(/\[\s*\w+\s*:\s*string\s*\]\s*:/);
    }
  );

  it.each(specFiles().map((f) => [path.basename(f), f]))(
    '%s registers through TurboModuleRegistry',
    (_name, file) => {
      const source = fs.readFileSync(file, 'utf8');
      expect(source).toMatch(/TurboModuleRegistry\.(get|getEnforcing)</);
      expect(source).toMatch(/extends\s+TurboModule/);
    }
  );

  it('models arbitrary metadata as UnsafeObject', () => {
    const source = fs.readFileSync(path.join(specDir, 'NativeMetaMapRNSdk.ts'), 'utf8');
    expect(source).toContain('UnsafeObject');
    expect(source).toMatch(/metadata\?:\s*UnsafeObject\s*\|\s*null/);
  });

  it('exposes the native module under the name index.js looks up', () => {
    const source = fs.readFileSync(path.join(specDir, 'NativeMetaMapRNSdk.ts'), 'utf8');
    const registered = source.match(/TurboModuleRegistry\.get<Spec>\('([^']+)'\)/);

    expect(registered).not.toBeNull();
    expect(fs.readFileSync(path.join(root, 'index.js'), 'utf8')).toContain(
      `TurboModuleRegistry.get('${registered![1]}')`
    );
  });
});
