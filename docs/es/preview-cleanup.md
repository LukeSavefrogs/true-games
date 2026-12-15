# Limpieza de las vistas previas

La GitHub App de Render crea un deployment de GitHub por cada push a una pull request, en un environment llamado `<branch> - veroplay PR #<N>`. Sin limpieza se acumulan en la página del repositorio (Deployments y Settings → Environments).

El workflow **Preview cleanup** (`.github/workflows/preview-cleanup.yml`) los elimina:

- **Cuando una PR se fusiona o se cierra**: los deployments de esa PR y su environment.
- **A mano** (Actions → Preview cleanup → Run workflow): los deployments y environments de todas las PR que no están abiertas. Marca **dry_run** para ver solo la lista de lo que se eliminaría.

Solo toca los environments que terminan en ` PR #<N>`: nunca `production` ni `main - veroplay`. Una PR reabierta recibe un nuevo environment en su siguiente push.

## Token

`GITHUB_TOKEN` puede eliminar deployments pero no environments, que requieren el permiso Administration del repositorio. Sin el token de abajo, el workflow elimina igualmente los deployments y deja los environments, con un aviso.

1. Crea un [token fine-grained](https://github.com/settings/personal-access-tokens/new): resource owner tu cuenta, **Only select repositories** → `true-games`, permisos del repositorio **Administration: Read and write** y **Deployments: Read and write**. Elige una caducidad (después deja de funcionar: renuévalo).
2. Añádelo como secret del repositorio llamado `PREVIEW_CLEANUP_TOKEN` (Settings → Secrets and variables → Actions → New repository secret).
3. Ejecuta el workflow a mano una vez para limpiar los restos antiguos.

Con el token, el workflow también lo usa para los deployments (5.000 peticiones por hora en lugar de 1.000), así que una limpieza completa de cientos de deployments cabe en una sola ejecución.
