import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAllowedHost,
  isValidBearerToken,
  isValidOriginHeader,
  readRequiredConfig,
} from '../src/security.mjs';

const token = 'qengine-test-token-0123456789-abcdef';

test('bearer validation requires exact token and constant-time comparable length', () => {
  assert.equal(isValidBearerToken(`Bearer ${token}`, token), true);
  assert.equal(isValidBearerToken(`Bearer ${token}x`, token), false);
  assert.equal(isValidBearerToken(token, token), false);
  assert.equal(isValidBearerToken(`Bearer ${token}`, 'short'), false);
  assert.equal(isValidBearerToken(`Bearer ${token}`, token + 'different'), false);
  assert.equal(isValidBearerToken(`Bearer ${token}\\n`, token), false);
});

test('host validation is exact and case insensitive', () => {
  assert.equal(isAllowedHost('qengine-mcp.onrender.com', 'qengine-mcp.onrender.com'), true);
  assert.equal(isAllowedHost('QENGINE-MCP.ONRENDER.COM', 'qengine-mcp.onrender.com'), true);
  assert.equal(isAllowedHost('attacker.example', 'qengine-mcp.onrender.com'), false);
  assert.equal(isAllowedHost('qengine-mcp.onrender.com.attacker.example', 'qengine-mcp.onrender.com'), false);
});

test('origin validation accepts absent and valid HTTP(S) origins only', () => {
  assert.equal(isValidOriginHeader(undefined), true);
  assert.equal(isValidOriginHeader('https://chatgpt.com'), true);
  assert.equal(isValidOriginHeader('http://localhost:3000'), true);
  assert.equal(isValidOriginHeader('javascript:alert(1)'), false);
  assert.equal(isValidOriginHeader('https://chatgpt.com/path'), false);
  assert.equal(isValidOriginHeader('null'), false);
});

test('required config rejects missing secrets and non-HTTPS remote backends', () => {
  assert.throws(() => readRequiredConfig({}), /QENGINE_API_BASE_URL is required/);
  assert.throws(() => readRequiredConfig({
    QENGINE_API_BASE_URL: 'http://qengine.example',
    QENGINE_AGENT_API_KEY: token,
    QENGINE_MCP_API_KEY: token,
    MCP_ALLOWED_HOST: 'mcp.example',
  }), /must use HTTPS/);
  const config = readRequiredConfig({
    QENGINE_API_BASE_URL: 'https://qengine.example/',
    QENGINE_AGENT_API_KEY: token,
    QENGINE_MCP_API_KEY: token,
    MCP_ALLOWED_HOST: 'mcp.example',
    PORT: '10000',
  });
  assert.equal(config.apiBaseUrl, 'https://qengine.example');
  assert.equal(config.allowedHost, 'mcp.example');
  assert.equal(config.port, 10000);
  assert.throws(() => readRequiredConfig({
    QENGINE_API_BASE_URL: 'https://qengine.example/api',
    QENGINE_AGENT_API_KEY: token,
    QENGINE_MCP_API_KEY: token,
    MCP_ALLOWED_HOST: 'mcp.example',
  }), /origin without credentials, paths/);
  assert.throws(() => readRequiredConfig({
    QENGINE_API_BASE_URL: 'https://qengine.example',
    QENGINE_AGENT_API_KEY: token,
    QENGINE_MCP_API_KEY: token,
    MCP_ALLOWED_HOST: 'mcp.example',
    PORT: '99999',
  }), /PORT must be an integer/);
});
