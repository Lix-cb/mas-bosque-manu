import assert from 'node:assert/strict';
import { test } from 'node:test';

import { evaluateInbound, parseNetshRules } from '../scripts/diagnostics/windows-network.ts';

const NODE = 'C:\\Program Files\\nodejs\\node.exe';

// Shape of `netsh advfirewall firewall show rule name=all dir=in verbose` on a Spanish
// Windows, decoded as latin1 (the accented letters arrive as code-page bytes).
const SPANISH = `
Nombre de regla:                      node.exe
----------------------------------------------------------------------
Descripción:                          node.exe
Habilitada:                           S\u00a1
Dirección:                            Dentro
Perfiles:                             Privada
LocalIP:                              Cualquiera
Protocolo:                            TCP
LocalPort:                            Cualquiera
Programa:                             C:\\Program Files\\nodejs\\node.exe
Acci\u00a2n:                               Permitir

Nombre de regla:                      node.exe
----------------------------------------------------------------------
Habilitada:                           S\u00a1
Perfiles:                             P\u00a3blica
Protocolo:                            TCP
LocalPort:                            Cualquiera
Programa:                             C:\\Program Files\\nodejs\\node.exe
Acci\u00a2n:                               Bloquear

Nombre de regla:                      Mas Bosque Manu (API, panel, Expo)
----------------------------------------------------------------------
Habilitada:                           S\u00a1
Perfiles:                             Privada
Protocolo:                            TCP
LocalPort:                            4000,5173,8081,8082
Programa:                             Cualquiera
Acci\u00a2n:                               Permitir

Nombre de regla:                      Regla deshabilitada
----------------------------------------------------------------------
Habilitada:                           No
Perfiles:                             Cualquiera
Protocolo:                            TCP
LocalPort:                            4000
Acci\u00a2n:                               Bloquear
`;

const APP_PACKAGE_RULE = `
Nombre de regla:                      Microsoft Store
----------------------------------------------------------------------
Habilitada:                           S¡
Perfiles:                             Dominio,Privada,P£blica
Protocolo:                            Cualquiera
Acci¢n:                               Permitir
`;

const ENGLISH = `
Rule Name:                            Old Node
----------------------------------------------------------------------
Enabled:                              Yes
Profiles:                             Domain,Private,Public
Protocol:                             TCP
LocalPort:                            3000-4999
Program:                              C:\\nvm\\v20.0.0\\node.exe
Action:                               Block
`;

test('netsh rules are read in Spanish and English', () => {
  const rules = parseNetshRules(SPANISH + ENGLISH);
  assert.equal(rules.length, 5);
  assert.deepEqual(rules[0], {
    name: 'node.exe',
    enabled: true,
    profiles: ['private'],
    protocol: 'tcp',
    localPorts: 'any',
    program: NODE,
    action: 'allow',
  });
  assert.deepEqual(rules[1].profiles, ['public']);
  assert.equal(rules[1].action, 'block');
  assert.deepEqual(rules[2].localPorts, ['4000', '5173', '8081', '8082']);
  assert.equal(rules[2].program, null);
  assert.equal(rules[3].enabled, false);
  assert.deepEqual(rules[4].profiles, ['domain', 'private', 'public']);
  assert.deepEqual(rules[4].localPorts, ['3000-4999']);
});

test('a block rule wins, disabled rules and other programs are ignored', () => {
  const rules = parseNetshRules(SPANISH + APP_PACKAGE_RULE + ENGLISH);
  assert.equal(evaluateInbound(rules, { port: 4000, program: NODE, category: 'private' }).verdict, 'allowed');
  assert.deepEqual(evaluateInbound(rules, { port: 4000, program: NODE, category: 'public' }), {
    verdict: 'blocked',
    rules: ['node.exe'],
  });
  // The old Node rule blocks another executable, so it does not apply to this one, and the
  // app-package rule names neither a port nor a program.
  assert.equal(evaluateInbound(rules, { port: 4000, program: NODE, category: 'domain' }).verdict, 'no-rule');
  assert.equal(
    evaluateInbound(rules, { port: 4500, program: 'C:\\NVM\\v20.0.0\\NODE.EXE', category: 'private' }).verdict,
    'blocked',
  );
});
