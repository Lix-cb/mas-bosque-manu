// Read-only view of the Windows settings that decide whether phones can reach this laptop:
// the network profile (Private/Public) and the inbound firewall rules. Both are read
// without administrator rights (Get-NetConnectionProfile and `netsh advfirewall`).
import { spawnSync } from 'node:child_process';
import path from 'node:path';

export type NetworkCategory = 'private' | 'public' | 'domain';

export type NetworkProfile = { interfaceAlias: string; name: string; category: NetworkCategory };

export type FirewallRule = {
  name: string;
  enabled: boolean;
  profiles: NetworkCategory[];
  protocol: 'tcp' | 'udp' | 'any' | 'other';
  /** 'any', or the list as netsh prints it (single ports and ranges such as 8000-8100). */
  localPorts: 'any' | string[];
  /** null when the rule applies to every program. */
  program: string | null;
  action: 'allow' | 'block' | 'other';
};

export type InboundVerdict = { verdict: 'allowed' | 'blocked' | 'no-rule'; rules: string[] };

// netsh prints labels and values in the language of Windows and in the console code page.
// The output is decoded as latin1 and matched with patterns that accept the Spanish and
// English wording, where an accented letter may show up as one or two characters.
const ANY = /^(cualquiera|any|todos|all)$/i;
const LABELS = {
  name: /^(nombre de regla|rule name)$/i,
  enabled: /^(habilitada|enabled)$/i,
  profiles: /^(perfiles|profiles)$/i,
  protocol: /^(protocolo|protocol)$/i,
  localPort: /^localport$/i,
  program: /^(programa|program)$/i,
  action: /^(acci.{1,2}n|action)$/i,
};

function parseProfiles(value: string): NetworkCategory[] {
  if (ANY.test(value.trim())) return ['domain', 'private', 'public'];
  const result = new Set<NetworkCategory>();
  for (const token of value.split(',')) {
    if (/dom/i.test(token)) result.add('domain');
    if (/priv/i.test(token)) result.add('private');
    if (/p.{1,2}bl/i.test(token)) result.add('public');
  }
  return [...result];
}

function emptyRule(name: string): FirewallRule {
  return { name, enabled: false, profiles: [], protocol: 'any', localPorts: 'any', program: null, action: 'other' };
}

/** Parses the output of `netsh advfirewall firewall show rule name=all dir=in verbose`. */
export function parseNetshRules(output: string): FirewallRule[] {
  const rules: FirewallRule[] = [];
  let current: FirewallRule | null = null;
  for (const line of output.split(/\r?\n/)) {
    const match = /^([^:]+?):\s*(.*)$/.exec(line.trim());
    if (!match) continue;
    const [, label, rawValue] = match;
    const value = rawValue.trim();
    if (LABELS.name.test(label)) {
      current = emptyRule(value);
      rules.push(current);
      continue;
    }
    if (!current) continue;
    if (LABELS.enabled.test(label)) current.enabled = /^(s.{1,2}|yes)$/i.test(value);
    else if (LABELS.profiles.test(label)) current.profiles = parseProfiles(value);
    else if (LABELS.protocol.test(label)) {
      current.protocol = /^tcp$/i.test(value) ? 'tcp' : /^udp$/i.test(value) ? 'udp' : ANY.test(value) ? 'any' : 'other';
    } else if (LABELS.localPort.test(label)) {
      current.localPorts = ANY.test(value) || value === '' ? 'any' : value.split(',').map((part) => part.trim());
    } else if (LABELS.program.test(label)) current.program = ANY.test(value) || value === '' ? null : value;
    else if (LABELS.action.test(label)) {
      current.action = /^(permitir|allow)$/i.test(value) ? 'allow' : /^(bloquear|block)$/i.test(value) ? 'block' : 'other';
    }
  }
  return rules;
}

function portMatches(rule: FirewallRule, port: number): boolean {
  if (rule.localPorts === 'any') return true;
  return rule.localPorts.some((entry) => {
    const range = /^(\d+)-(\d+)$/.exec(entry);
    if (range) return port >= Number(range[1]) && port <= Number(range[2]);
    return Number(entry) === port;
  });
}

function expandWindowsVariables(value: string): string {
  return value.replace(/%([^%]+)%/g, (whole, name: string) => process.env[name] ?? whole);
}

function programMatches(rule: FirewallRule, executable: string): boolean {
  if (rule.program === null) return true;
  const normalize = (value: string) => path.win32.normalize(expandWindowsVariables(value)).toLowerCase();
  return normalize(rule.program) === normalize(executable);
}

/**
 * What Windows does with an inbound TCP connection to `port` of `program` on a network of
 * `category`: a matching block rule wins over any allow rule. Only rules that name the
 * port or the program count: netsh does not show the app-package condition of Windows app
 * rules (Microsoft Store, Xbox…), which then look like "any program, any port". Rules
 * restricted to remote addresses are treated like the others: this is an estimate, and
 * the real test is opening the API from the phone.
 */
export function evaluateInbound(
  rules: FirewallRule[],
  query: { port: number; program: string; category: NetworkCategory },
): InboundVerdict {
  const matching = rules.filter(
    (rule) =>
      rule.enabled &&
      (rule.localPorts !== 'any' || rule.program !== null) &&
      rule.profiles.includes(query.category) &&
      (rule.protocol === 'tcp' || rule.protocol === 'any') &&
      portMatches(rule, query.port) &&
      programMatches(rule, query.program),
  );
  const blocking = matching.filter((rule) => rule.action === 'block');
  if (blocking.length > 0) return { verdict: 'blocked', rules: blocking.map((rule) => rule.name) };
  const allowing = matching.filter((rule) => rule.action === 'allow');
  if (allowing.length > 0) return { verdict: 'allowed', rules: allowing.map((rule) => rule.name) };
  return { verdict: 'no-rule', rules: [] };
}

/** Inbound rules, or null when netsh is not available or fails. */
export function readFirewallRules(): FirewallRule[] | null {
  if (process.platform !== 'win32') return null;
  const result = spawnSync('netsh', ['advfirewall', 'firewall', 'show', 'rule', 'name=all', 'dir=in', 'verbose'], {
    encoding: 'latin1',
    timeout: 20_000,
    windowsHide: true,
  });
  if (result.status !== 0 || !result.stdout) return null;
  return parseNetshRules(result.stdout);
}

function toCategory(value: string): NetworkCategory {
  if (/^private$/i.test(value)) return 'private';
  if (/^domain/i.test(value)) return 'domain';
  return 'public';
}

/** Network profile of each connected adapter, or null when it cannot be read. */
export function readNetworkProfiles(): NetworkProfile[] | null {
  if (process.platform !== 'win32') return null;
  const script =
    '[Console]::OutputEncoding = [Text.Encoding]::UTF8; ' +
    "@(Get-NetConnectionProfile | ForEach-Object { @{ alias = $_.InterfaceAlias; name = $_.Name; category = [string]$_.NetworkCategory } }) | ConvertTo-Json -Compress";
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    encoding: 'utf8',
    timeout: 20_000,
    windowsHide: true,
  });
  if (result.status !== 0 || !result.stdout.trim()) return null;
  try {
    const parsed: unknown = JSON.parse(result.stdout.trim());
    const list = (Array.isArray(parsed) ? parsed : [parsed]) as { alias?: string; name?: string; category?: string }[];
    return list.map((entry) => ({
      interfaceAlias: entry.alias ?? '',
      name: entry.name ?? '',
      category: toCategory(entry.category ?? ''),
    }));
  } catch {
    return null;
  }
}

export const CATEGORY_LABEL: Record<NetworkCategory, string> = {
  private: 'Privada',
  public: 'Pública',
  domain: 'Dominio',
};
