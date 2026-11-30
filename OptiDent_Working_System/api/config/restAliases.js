/**
 * REST resource aliases.
 *
 * The existing handlers are POST routes with verb names (e.g. POST /update_user). These helpers add
 * noun-based REST paths on top of them, so one resource can be changed with PUT and removed with DELETE:
 *   PUT    /api/admin/users/:id                -> POST /api/admin/update_user   (id goes in body.id)
 *   DELETE /api/admin/users/:id                -> POST /api/admin/delete_user   (deactivates the account)
 * The old POST paths still work, so the frontend does not need to change.
 */

/**
 * Register `method` on `resourcePath` (must contain :id) and hand the request to the existing
 * POST handler at `targetPath`, with the id copied into the body field that handler reads (`idField`).
 */
export function aliasWithId(router, method, resourcePath, targetPath, idField) {
    router[method](resourcePath, (req, res, next) => {
        // The id in the URL is the authority: drop body.email so resolveUserQuery cannot pick a different user
        req.body = { ...(req.body || {}), [idField]: req.params.id };
        delete req.body.email;
        req.method = 'POST';
        req.url = targetPath; // path relative to this router's mount point
        router.handle(req, res, next);
    });
}

/** Register a GET noun path that serves the existing GET handler at `targetPath` (no body change). */
export function aliasGet(router, resourcePath, targetPath) {
    router.get(resourcePath, (req, res, next) => {
        req.url = targetPath;
        router.handle(req, res, next);
    });
}
