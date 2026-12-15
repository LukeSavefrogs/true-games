# Pulizia delle anteprime

La GitHub App di Render crea un deployment GitHub per ogni push su una pull request, in un environment chiamato `<branch> - veroplay PR #<N>`. Senza pulizia si accumulano nella pagina del repository (Deployments e Settings → Environments).

Il workflow **Preview cleanup** (`.github/workflows/preview-cleanup.yml`) li elimina:

- **Quando una PR viene unita o chiusa**: i deployment di quella PR e il suo environment.
- **A mano** (Actions → Preview cleanup → Run workflow): i deployment e gli environment di tutte le PR non aperte. Spunta **dry_run** per vedere solo l'elenco di cosa verrebbe eliminato.

Tocca solo gli environment che finiscono con ` PR #<N>`: mai `production` né `main - veroplay`. Una PR riaperta riceve un nuovo environment al push successivo.

## Token

`GITHUB_TOKEN` può eliminare i deployment ma non gli environment, che richiedono il permesso Administration del repository. Senza il token qui sotto il workflow elimina comunque i deployment e lascia gli environment, con un avviso.

1. Crea un [token fine-grained](https://github.com/settings/personal-access-tokens/new): resource owner il tuo account, **Only select repositories** → `true-games`, permessi del repository **Administration: Read and write** e **Deployments: Read and write**. Scegli una scadenza (dopo smette di funzionare: rinnovalo).
2. Aggiungilo come secret del repository chiamato `PREVIEW_CLEANUP_TOKEN` (Settings → Secrets and variables → Actions → New repository secret).
3. Avvia il workflow a mano una volta per pulire i vecchi avanzi.

Con il token il workflow lo usa anche per i deployment (5.000 richieste all'ora invece di 1.000), così una pulizia completa di centinaia di deployment sta in un solo run.
