import { validateUniversalGameDNA, type InterfaceProfile, type UniversalGameDNA } from './universalGameDNA.ts';

export const INTERFACE_INTELLIGENCE_SCHEMA = 'qengine.interface-intelligence/v1' as const;
export type InterfaceDiagnosticSeverity = 'info' | 'warning' | 'error';
export interface InterfaceDiagnostic {
  severity: InterfaceDiagnosticSeverity;
  code: string;
  path: string;
  message: string;
}
export interface InterfaceIntelligenceReport {
  schemaVersion: typeof INTERFACE_INTELLIGENCE_SCHEMA;
  valid: boolean;
  metrics: {
    hudCount: number;
    surfaceCount: number;
    inputActionCount: number;
    accessibilityCoverage: number;
    responsiveReady: boolean;
    touchReady: boolean;
  };
  diagnostics: InterfaceDiagnostic[];
}

function add(diagnostics: InterfaceDiagnostic[], severity: InterfaceDiagnosticSeverity, code: string, path: string, message: string): void {
  diagnostics.push({ severity, code, path, message });
}
function duplicateIds(values: Array<{ id: string }>): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const value of values) {
    if (seen.has(value.id)) duplicates.add(value.id);
    seen.add(value.id);
  }
  return [...duplicates];
}
function validateLayout(profile: InterfaceProfile, dna: UniversalGameDNA, diagnostics: InterfaceDiagnostic[]) {
  const layout = profile.layout;
  const responsiveReady = layout?.responsive === true;
  if (!layout) add(diagnostics, 'warning', 'ui.layout.unspecified', 'interface.layout', 'Responsive layout and safe-area behavior are not declared.');
  else {
    const breakpoints = layout.breakpoints ?? [];
    if (breakpoints.some((value) => !Number.isInteger(value) || value < 320 || value > 3840) ||
      breakpoints.some((value, index) => index > 0 && value <= breakpoints[index - 1]!)) {
      add(diagnostics, 'error', 'ui.breakpoints.invalid', 'interface.layout.breakpoints', 'Breakpoints must be unique, strictly increasing integer CSS widths from 320 to 3840.');
    }
    if (layout.minTapTargetPx !== undefined && (!Number.isFinite(layout.minTapTargetPx) || layout.minTapTargetPx < 24 || layout.minTapTargetPx > 128)) {
      add(diagnostics, 'error', 'ui.tap_target.invalid', 'interface.layout.minTapTargetPx', 'Tap target size must be between 24 and 128 CSS pixels.');
    }
  }
  if (responsiveReady && layout?.breakpoints?.length === 0) {
    add(diagnostics, 'warning', 'ui.breakpoints.missing', 'interface.layout.breakpoints', 'Responsive layout is enabled without explicit breakpoint guidance.');
  }
  if (!responsiveReady) add(diagnostics, 'warning', 'ui.responsive.missing', 'interface.layout.responsive', 'Responsive layout behavior is not explicitly enabled.');
  const touchRequired = (profile.input ?? []).some((entry) => entry.devices.includes('touch') || entry.devices.includes('virtual'));
  const touchReady = !touchRequired || (layout?.minTapTargetPx ?? 0) >= 44;
  if (touchRequired && !touchReady) add(diagnostics, 'warning', 'ui.touch.target_small', 'interface.layout.minTapTargetPx', 'Touch/virtual input should target at least 44 CSS pixels for comfortable interaction.');
  if (touchRequired && ['mobile', 'pwa'].includes(dna.runtime.platform) && layout?.safeAreaInsets !== true) {
    add(diagnostics, 'warning', 'ui.safe_area.missing', 'interface.layout.safeAreaInsets', 'Mobile/PWA touch layouts should account for device safe-area insets.');
  }
  return { responsiveReady, touchReady };
}

function validateHud(profile: InterfaceProfile, diagnostics: InterfaceDiagnostic[]): number {
  const hud = profile.hud ?? [];
  const duplicates = duplicateIds(hud);
  for (const id of duplicates) add(diagnostics, 'error', 'ui.hud.id_duplicate', 'interface.hud', 'HUD element id is duplicated: ' + id + '.');
  for (const [index, item] of hud.entries()) {
    if (!item.id.trim() || !item.purpose.trim()) add(diagnostics, 'error', 'ui.hud.invalid', 'interface.hud[' + index + ']', 'HUD elements require a stable id and purpose.');
    if (!Number.isFinite(item.priority) || item.priority < 0) add(diagnostics, 'error', 'ui.hud.priority', 'interface.hud[' + index + '].priority', 'HUD priority must be a finite non-negative number.');
  }
  if (hud.length === 0) add(diagnostics, 'info', 'ui.hud.unspecified', 'interface.hud', 'No HUD elements are declared.');
  return hud.length;
}

function validateSurfaces(profile: InterfaceProfile, diagnostics: InterfaceDiagnostic[]): number {
  const surfaces = profile.surfaces ?? [];
  for (const id of duplicateIds(surfaces)) add(diagnostics, 'error', 'ui.surface.id_duplicate', 'interface.surfaces', 'UI surface id is duplicated: ' + id + '.');
  for (const [index, surface] of surfaces.entries()) {
    if (!surface.id.trim() || !surface.purpose.trim()) add(diagnostics, 'error', 'ui.surface.invalid', 'interface.surfaces[' + index + ']', 'UI surfaces require a stable id and purpose.');
  }
  return surfaces.length;
}

function validateInputs(profile: InterfaceProfile, diagnostics: InterfaceDiagnostic[]): number {
  const inputs = profile.input ?? [];
  const actions = new Set<string>();
  const bindingOwners = new Map<string, string>();
  for (const [index, input] of inputs.entries()) {
    if (!input.action.trim()) add(diagnostics, 'error', 'ui.input.action_required', 'interface.input[' + index + '].action', 'Input action requires a non-empty name.');
    if (actions.has(input.action)) add(diagnostics, 'error', 'ui.input.action_duplicate', 'interface.input[' + index + '].action', 'Input action names must be unique.');
    actions.add(input.action);
    if (input.devices.length === 0) add(diagnostics, 'warning', 'ui.input.device_missing', 'interface.input[' + index + '].devices', 'Input action has no declared device.');
    if (new Set(input.devices).size !== input.devices.length) add(diagnostics, 'error', 'ui.input.device_duplicate', 'interface.input[' + index + '].devices', 'Input devices must be unique per action.');
    for (const binding of input.bindings ?? []) {
      if (!binding.trim()) add(diagnostics, 'error', 'ui.input.binding_empty', 'interface.input[' + index + '].bindings', 'Input bindings cannot be empty.');
      for (const device of input.devices) {
        const key = device + ':' + binding.toLowerCase();
        const owner = bindingOwners.get(key);
        if (owner && owner !== input.action) add(diagnostics, 'warning', 'ui.input.binding_collision', 'interface.input[' + index + '].bindings', 'Binding "' + binding + '" is shared by actions "' + owner + '" and "' + input.action + '" for ' + device + '.');
        else bindingOwners.set(key, input.action);
      }
    }
  }
  return inputs.length;
}

function validateAccessibility(profile: InterfaceProfile, dna: UniversalGameDNA, diagnostics: InterfaceDiagnostic[]): number {
  const accessibility = profile.accessibility ?? {};
  const required: Array<keyof NonNullable<InterfaceProfile['accessibility']>> = [
    'reducedMotion', 'scalableText', 'remappableInput', 'colorIndependentSignals',
    'focusNavigation', 'screenReaderLabels',
  ];
  let supported = 0;
  for (const key of required) {
    if (accessibility[key] === true) supported += 1;
    else add(diagnostics, 'warning', 'ui.accessibility.' + key + '.missing', 'interface.accessibility.' + key, 'Accessibility support is not explicitly enabled.');
  }
  if (dna.audioVisual.voice?.enabled && accessibility.captions !== true) {
    add(diagnostics, 'warning', 'ui.accessibility.captions_missing', 'interface.accessibility.captions', 'Voice-enabled content should provide captions or an equivalent text alternative.');
  }
  if (accessibility.highContrast !== true) add(diagnostics, 'info', 'ui.accessibility.high_contrast_optional', 'interface.accessibility.highContrast', 'High-contrast mode is not declared; verify that default contrast still meets the product target.');
  return supported / required.length;
}

/** Analyze HUD, surfaces, input maps, responsive layout and accessibility without rewriting authored UI intent. */
export function analyzeInterfaceProfile(dna: UniversalGameDNA): InterfaceIntelligenceReport {
  const diagnostics: InterfaceDiagnostic[] = [];
  const validation = validateUniversalGameDNA(dna);
  for (const issue of validation.issues) add(diagnostics, 'error', issue.code, issue.path, issue.message);
  const profile = dna.interface;
  const layout = validateLayout(profile, dna, diagnostics);
  const hudCount = validateHud(profile, diagnostics);
  const surfaceCount = validateSurfaces(profile, diagnostics);
  const inputActionCount = validateInputs(profile, diagnostics);
  const accessibilityCoverage = validateAccessibility(profile, dna, diagnostics);
  return {
    schemaVersion: INTERFACE_INTELLIGENCE_SCHEMA,
    valid: validation.valid && !diagnostics.some((item) => item.severity === 'error'),
    metrics: {
      hudCount,
      surfaceCount,
      inputActionCount,
      accessibilityCoverage: Number(accessibilityCoverage.toFixed(4)),
      responsiveReady: layout.responsiveReady,
      touchReady: layout.touchReady,
    },
    diagnostics,
  };
}
