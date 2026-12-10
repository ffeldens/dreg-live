import { describe, expect, it } from 'vitest'
import { isPrivateAddress } from './url-safety'

describe('isPrivateAddress', () => {
  it.each([
    '127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.0.1', '::1', '::', '::ffff:127.0.0.1', '::ffff:7f00:1',
    'fe80::1', 'fc00::1', 'fd12::1', '64:ff9b::7f00:1', '64:ff9b::a9fe:a9fe', '2002:7f00:1::1', '2001:0:4136:e378:8000:63bf:3fff:fdd2', '2001:db8::1', 'ff02::1',
  ])('bloqueia %s', (ip) => expect(isPrivateAddress(ip)).toBe(true))
  it.each(['8.8.8.8', '151.101.1.1', '2606:4700:4700::1111', '2a00:1450:4001:81b::200e'])('permite %s', (ip) => expect(isPrivateAddress(ip)).toBe(false))
})
