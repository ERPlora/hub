// postToBank(url, fields): the browser leaves for Redsys's payment page by posting it the signed fields exactly as the
// Hub gave them, in a form nobody sees.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { postToBank } from './redsys-form';

const URL = 'https://sis-t.redsys.es:25443/sis/realizarPago';
const FIELDS = {
  Ds_SignatureVersion: 'HMAC_SHA512_V2',
  Ds_MerchantParameters: 'eyJEc19NZXJjaGFudF9BbW91bnQiOiI3NTAifQ',
  Ds_Signature: 'q-x_Z0==',
};

function posting() {
  const posted: HTMLFormElement[] = [];
  vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(function (this: HTMLFormElement) {
    posted.push(this);
  });
  return posted;
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('postToBank', () => {
  it('posts the signed fields, as they are, to the bank’s page', () => {
    const posted = posting();
    postToBank(URL, FIELDS);
    expect(posted).toHaveLength(1);
    const [form] = posted;
    expect([form.method, form.action, form.isConnected]).toEqual(['post', URL, true]);
    expect(Object.fromEntries(new FormData(form))).toEqual(FIELDS);
  });

  it('shows nothing of the form', () => {
    const posted = posting();
    postToBank(URL, FIELDS);
    const types = [...posted[0].querySelectorAll('input')].map((input) => input.type);
    expect(types).toEqual(['hidden', 'hidden', 'hidden']);
  });
});
