import { expect, it } from 'vitest';
import { emailProblem } from './email';

it.each(['', '  ', 'Info@theoldfashioned.nl', ' a.b+c@voor-beeld.co.uk '])('accepts %j', (text) => {
  expect(emailProblem(text)).toBeNull();
});
it.each(['abc', 'abc@', '@abc.nl', 'a b@c.nl', 'abc@def', 'a@b@c.nl', 'a@.nl', 'a@b.'])('refuses %j', (text) => {
  expect(emailProblem(text)).toBeTruthy();
});
