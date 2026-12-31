/**
 * An instance, a scene and a modal of others, where the ID of the instance and that of the scene
 * contain the ones given, such as 112 for 12. Lists of what belongs to those must leave them out (B82).
 */
export async function addSimilarIds(php: (code: string) => Promise<any>, instance: number, scene: number): Promise<{ scene: number; modal: number; remove: () => Promise<void> }> {
    const ids: { instance: number; scene: number; modal: number } = await php(`
        $add = function ($type, $like, $title, $meta) {
            for ($n = 1; get_post((int) "$like$n"); $n++);
            $id = wp_insert_post(array('import_id' => (int) "$like$n", 'post_type' => $type, 'post_status' => 'publish', 'post_title' => $title, 'meta_input' => $meta));
            if ("$like$n" !== (string) $id) throw new Exception("The $type got ID $id.");
            return $id;
        };
        $instance = $add('instance', ${instance}, 'Another instance', array());
        $scene = $add('scene', ${scene}, 'Scene of another instance', array('scene_location' => $instance, 'scene_published' => 'published'));
        $modal = wp_insert_post(array('post_type' => 'modal', 'post_status' => 'publish', 'post_title' => 'Modal of another scene', 'meta_input' => array('modal_location' => $instance, 'modal_scene' => $scene, 'icon_function' => 'Modal')));
        return array('instance' => $instance, 'scene' => $scene, 'modal' => $modal);`);
    return {
        scene: ids.scene,
        modal: ids.modal,
        remove: () => php(`foreach (array(${ids.modal}, ${ids.scene}, ${ids.instance}) as $id) wp_delete_post($id, true); return null;`),
    };
}
