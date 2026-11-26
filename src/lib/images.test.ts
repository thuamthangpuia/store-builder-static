import assert from 'node:assert/strict';
import { test } from 'node:test';
import { imageAt, responsiveImage } from './images.ts';

const sized = '/api/media/t1/abc.sized.jpg';

test('imageAt points at the resized WebP copy', () => {
  assert.equal(imageAt(sized, 160), '/api/media/t1/abc.w160.webp');
  assert.equal(
    imageAt('https://cdn.example.test/t1/abc.sized.png', 480),
    'https://cdn.example.test/t1/abc.w480.webp'
  );
});

test('images without copies are used as they are', () => {
  for (const url of [
    '/api/media/t1/abc.jpg',
    '/api/media/t1/anim.gif',
    'https://example.test/photo.jpg',
    'https://example.test/x.sized.jpg?v=1',
  ]) {
    assert.equal(imageAt(url, 160), url);
    assert.deepEqual(responsiveImage(url, '100vw'), { src: url });
  }
});

test('responsiveImage lists every width', () => {
  assert.deepEqual(responsiveImage(sized, '50vw'), {
    src: '/api/media/t1/abc.w1200.webp',
    srcSet:
      '/api/media/t1/abc.w160.webp 160w, /api/media/t1/abc.w480.webp 480w, /api/media/t1/abc.w1200.webp 1200w',
    sizes: '50vw',
  });
});
