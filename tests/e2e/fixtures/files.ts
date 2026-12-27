import zlib from 'node:zlib';

/** Files that tests put on the site or upload. */

/** A plain PNG of the given size. */
export function png(width: number, height: number): Buffer {
    const chunk = (type: string, data: Buffer) => {
        const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
        const length = Buffer.alloc(4);
        length.writeUInt32BE(data.length);
        const check = Buffer.alloc(4);
        check.writeUInt32BE(zlib.crc32(body));
        return Buffer.concat([length, body, check]);
    };
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width, 0);
    header.writeUInt32BE(height, 4);
    header[8] = 8; // Bits per sample; colour type 0 is grayscale.
    const row = Buffer.alloc(width + 1, 0x90);
    row[0] = 0;
    return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk('IHDR', header),
        chunk('IDAT', zlib.deflateSync(Buffer.concat(Array.from({ length: height }, () => row)))),
        chunk('IEND', Buffer.alloc(0)),
    ]);
}

/** A scene's infographic, with an icon for each name. */
export const svg = (icons: string[], extra = '') => `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200" width="400" height="200">
<rect id="background" width="400" height="200" fill="#ddeeff"/>${extra}
<g id="icons">${icons.map((name, i) => `<g id="${name}"><rect x="${20 + i * 60}" y="60" width="40" height="40" fill="#336699"/></g>`).join('')}</g>
</svg>`;

/**
 * PHP that tells whether a file or folder is there, from the list of the folder
 * it is in. Use this, not file_exists() or is_dir(), after something was or could
 * have been deleted: Playground runs PHP in several workers, and one that saw the
 * file before another deleted it goes on saying that it exists.
 *
 * @param path A PHP expression, such as `WP_CONTENT_DIR . '/data'`.
 */
export const isListed = (path: string) => `in_array(basename(${path}), (array) @scandir(dirname(${path})), true)`;

/** Put a file in the Media Library's folder, and in the library. Returns its address. */
export function addMedia(php: (code: string) => Promise<any>, name: string, content: Buffer | string): Promise<string> {
    return php(`
        $folder = wp_upload_dir();
        file_put_contents($folder['path'] . '/${name}', base64_decode('${Buffer.from(content).toString('base64')}'));
        $type = wp_check_filetype('${name}');
        $id = wp_insert_attachment(array('post_title' => '${name}', 'post_mime_type' => $type['type'] ? $type['type'] : 'image/svg+xml', 'post_status' => 'inherit', 'guid' => $folder['url'] . '/${name}'), $folder['path'] . '/${name}');
        require_once ABSPATH . 'wp-admin/includes/image.php';
        wp_update_attachment_metadata($id, wp_generate_attachment_metadata($id, $folder['path'] . '/${name}'));
        return wp_get_attachment_url($id);`);
}
