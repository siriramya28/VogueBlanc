# Asset provenance

Sample events and copy are fictional. They do not imply affiliation with the named venues or real events.

The six SVG sample garments in `public/garments` are original illustrations created for VogueBlanc. They are transparent preset assets, not photographs or virtual try-on models.

The following photographs were downloaded from Unsplash's image CDN for the editorial demonstration. Review the [Unsplash License](https://unsplash.com/license) and any depicted third-party rights before reusing them in commercial campaign material. These are decorative/editorial images, not representations of actual listed events.

- `public/images/atelier.jpg`: https://images.unsplash.com/photo-1539109136881-3be0616acf4b
- `public/images/form.jpg`: https://images.unsplash.com/photo-1483985988355-763728e1935b
- `public/images/studio.jpg`: https://images.unsplash.com/photo-1441986300917-64674bd600d8

DM Sans and Italiana are bundled locally under the SIL Open Font License. Their license files are included in `public/fonts`. Font sources: [Google Fonts](https://github.com/google/fonts/tree/main/ofl).

Background processing uses [rembg](https://github.com/danielgatis/rembg) (MIT) and the compact `u2netp` model from [U²-Net](https://github.com/xuebinqin/U-2-Net) (Apache-2.0 project). Model downloads are checksum-validated by rembg's downloader. The model is not stored in this Git repository; the worker image caches it at build time.
