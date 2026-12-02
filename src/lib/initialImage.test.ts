import { initialImage } from './initialImage';

it('makes an image with the uppercase initial', () => {
  expect(decodeURIComponent(initialImage('ana'))).toContain('>A</text>');
});

it('cannot inject markup through the name', () => {
  const svg = decodeURIComponent(initialImage('<script>'));
  expect(svg).not.toContain('<script');
  expect(svg).toContain('></text>');
});
