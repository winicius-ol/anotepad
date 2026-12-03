import { expect, test } from '@playwright/test';

test.describe.serial('anotepad QA E2E Flows', () => {
  const slug = 'qa-nota-teste';
  const masterPass = 'senhaMestra123';
  const adminPass = 'e2e-admin-pass';

  test('1. Home page: navigation, random slug, and theme toggle', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Bloco de notas compartilhável,')).toBeVisible();

    // Theme toggle switches dark class on <html>
    const html = page.locator('html');
    const initiallyDark = await html.evaluate((el) => el.classList.contains('dark'));
    await page.getByTitle(/Mudar para tema/).click();
    const afterDark = await html.evaluate((el) => el.classList.contains('dark'));
    expect(afterDark).toBe(!initiallyDark);

    // Random slug button navigates to a generated URL
    await page.getByRole('button', { name: 'Aleatório' }).click();
    await expect(page).toHaveURL(/\/[a-z]+-[a-z0-9]+$/);
    await expect(page.getByText('Endereço disponível')).toBeVisible();

    // Go back and navigate via custom input
    await page.goto('/');
    await page.getByPlaceholder('meu-bloco-secreto').fill(slug);
    await page.getByRole('button', { name: 'Abrir bloco' }).click();
    await expect(page).toHaveURL(`/${slug}`);
    await expect(page.getByText(`Reivindicar /${slug}`)).toBeVisible();
  });

  test('2. Claim URL with master password, edit in WYSIWYG, Markdown, and Split modes', async ({
    page,
  }) => {
    await page.goto(`/${slug}`);

    // Password mismatch validation
    await page.getByPlaceholder('Ex: Pauta da reunião').fill('Lista QA');
    const passInputs = page.locator('input[type="password"]');
    await passInputs.nth(0).fill(masterPass);
    await passInputs.nth(1).fill('diferente');
    await page.getByRole('button', { name: 'Definir senha e começar a editar' }).click();
    await expect(page.getByText('As senhas não conferem.')).toBeVisible();

    // Valid claim
    await passInputs.nth(1).fill(masterPass);
    await page.getByRole('button', { name: 'Definir senha e começar a editar' }).click();

    await expect(page.getByText('Edição liberada')).toBeVisible();
    await expect(page.getByPlaceholder('Título do bloco de notas...')).toHaveValue('Lista QA');

    // Type in WYSIWYG editor
    const tiptap = page.locator('.tiptap');
    await tiptap.click();
    await tiptap.pressSequentially('Texto via WYSIWYG ');
    await page.getByTitle('Negrito').click();
    await tiptap.pressSequentially('negrito');

    // Switch to Markdown mode and verify content synced
    await page.getByRole('button', { name: 'Markdown', exact: true }).click();
    const mdArea = page.locator('textarea');
    await expect(mdArea).toHaveValue(/Texto via WYSIWYG/);
    await expect(mdArea).toHaveValue(/\*\*negrito\*\*/);

    // Edit directly in Markdown mode
    await mdArea.fill('# Cabeçalho QA\n\n- Item 1\n- Item 2\n\n**Texto Markdown**');

    // Switch to Split mode and verify live preview
    await page.getByRole('button', { name: 'Dividido' }).click();
    await expect(page.locator('.prose h1', { hasText: 'Cabeçalho QA' })).toBeVisible();
    await expect(page.locator('.prose strong', { hasText: 'Texto Markdown' })).toBeVisible();

    // Save explicitly and reload to confirm persistence
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText('Salvo')).toBeVisible();

    await page.reload();
    await expect(page.getByText('Edição liberada')).toBeVisible();
    await expect(page.locator('.tiptap h1', { hasText: 'Cabeçalho QA' })).toBeVisible();
  });

  test('3. Lock session, read-only visitor view, wrong password rejection, and unlock', async ({
    page,
    browser,
  }) => {
    // First unlock or visit in a fresh context (read-only visitor)
    const visitorContext = await browser.newContext();
    const visitorPage = await visitorContext.newPage();
    await visitorPage.goto(`/${slug}`);

    await expect(visitorPage.getByText('Somente leitura')).toBeVisible();
    await expect(visitorPage.locator('.prose h1', { hasText: 'Cabeçalho QA' })).toBeVisible();

    // Toggle raw Markdown view in read-only mode
    await visitorPage.getByRole('button', { name: 'Markdown', exact: true }).click();
    await expect(visitorPage.locator('pre')).toContainText('# Cabeçalho QA');
    await visitorPage.getByRole('button', { name: 'Visualizar' }).click();

    // Attempt unlock with wrong password
    await visitorPage.getByRole('button', { name: 'Desbloquear para editar' }).click();
    await visitorPage.getByPlaceholder('Senha mestra').fill('senha-errada');
    await visitorPage.getByRole('button', { name: 'Desbloquear', exact: true }).click();
    await expect(visitorPage.getByText('Senha mestra incorreta.')).toBeVisible();

    // Unlock with correct password
    await visitorPage.getByPlaceholder('Senha mestra').fill(masterPass);
    await visitorPage.getByRole('button', { name: 'Desbloquear', exact: true }).click();
    await expect(visitorPage.getByText('Edição liberada')).toBeVisible();

    // Lock session again
    await visitorPage.getByRole('button', { name: 'Trancar' }).click();
    await expect(visitorPage.getByText('Somente leitura')).toBeVisible();

    await visitorContext.close();
    await page.close();
  });

  test('4. Admin dashboard: login, stats, search, create, rename/reset password, and delete', async ({
    page,
  }) => {
    await page.goto('/admin');

    // Wrong admin password
    await page.getByPlaceholder('Senha do administrador').fill('errada');
    await page.getByRole('button', { name: 'Acessar Dashboard' }).click();
    await expect(page.getByText('Senha de administrador incorreta.')).toBeVisible();

    // Correct admin password
    await page.getByPlaceholder('Senha do administrador').fill(adminPass);
    await page.getByRole('button', { name: 'Acessar Dashboard' }).click();
    await expect(page.getByText('Blocos existentes')).toBeVisible();
    await expect(page.getByRole('link', { name: `/${slug}` })).toBeVisible();

    // Create a new note from admin
    await page.getByRole('button', { name: 'Novo bloco' }).click();
    await page.getByPlaceholder('ex: avisos-equipe').fill('admin-criado');
    const modal = page.locator('div.fixed');
    await modal.locator('input[type="password"]').fill('pass1234');
    await modal.getByRole('button', { name: 'Criar bloco' }).click();
    await expect(page.getByRole('link', { name: '/admin-criado' })).toBeVisible();

    // Search filters the table
    await page.getByPlaceholder('Buscar por URL, título ou conteúdo...').fill('admin-criado');
    await expect(page.getByRole('link', { name: '/admin-criado' })).toBeVisible();
    await expect(page.getByRole('link', { name: `/${slug}` })).toBeHidden();
    await page.getByPlaceholder('Buscar por URL, título ou conteúdo...').fill('');

    // Manage / rename & reset password on qa-nota-teste
    const row = page.locator('tr', { hasText: `/${slug}` });
    await row.getByRole('button', { name: 'Gerenciar' }).click();

    const editModal = page.locator('div.fixed');
    await editModal.locator('input').nth(0).fill('qa-nota-renomeada');
    await editModal.getByPlaceholder('Nova senha mestra (opcional)').fill('novaSenha99');
    await editModal.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByRole('link', { name: '/qa-nota-renomeada' })).toBeVisible();

    // Delete both notes (accept confirm dialog)
    page.on('dialog', (dialog) => dialog.accept());
    await page
      .locator('tr', { hasText: '/qa-nota-renomeada' })
      .getByRole('button', { name: 'Excluir' })
      .click();
    await expect(page.getByRole('link', { name: '/qa-nota-renomeada' })).toBeHidden();

    await page
      .locator('tr', { hasText: '/admin-criado' })
      .getByRole('button', { name: 'Excluir' })
      .click();
    await expect(page.getByText('Nenhum bloco de notas encontrado.')).toBeVisible();
  });

  test('5. General site password: admin sets, visitor unlocks and caches in browser, admin changes/removes', async ({
    page,
    browser,
  }) => {
    // 1. Admin enables site-wide password
    await page.goto('/admin');
    await page.getByPlaceholder('Senha do administrador').fill(adminPass);
    await page.getByRole('button', { name: 'Acessar Dashboard' }).click();
    await expect(page.getByText('Senha Geral do Site')).toBeVisible();

    await page
      .getByPlaceholder('Definir senha geral (mín. 4 caracteres)')
      .fill('geral2026');
    await page.getByRole('button', { name: 'Ativar senha geral' }).click();
    await expect(page.getByText('Senha geral atualizada!')).toBeVisible();

    // 2. Visitor is blocked on / and /:slug until entering general password
    const visitorCtx = await browser.newContext();
    const visitor = await visitorCtx.newPage();
    await visitor.goto('/');
    await expect(visitor.getByText('Digite a senha geral')).toBeVisible();

    // Wrong password rejected
    await visitor.getByPlaceholder('Senha geral do site').fill('errada');
    await visitor.getByRole('button', { name: 'Entrar' }).click();
    await expect(visitor.getByText('Senha geral incorreta.')).toBeVisible();

    // Correct password unlocks and caches in localStorage + cookie
    await visitor.getByPlaceholder('Senha geral do site').fill('geral2026');
    await visitor.getByRole('button', { name: 'Entrar' }).click();
    await expect(visitor.getByText('Bloco de notas compartilhável,')).toBeVisible();

    // Reloading or visiting a note URL does NOT ask again
    await visitor.goto('/qualquer-nota');
    await expect(visitor.getByText('Reivindicar /qualquer-nota')).toBeVisible();

    // 3. Admin changes the general password -> cached token is invalidated
    await page
      .getByPlaceholder('Digite uma nova senha geral (mín. 4 caracteres)')
      .fill('geralNova99');
    await page.getByRole('button', { name: 'Alterar senha geral' }).click();
    await expect(page.getByText('Senha geral atualizada!')).toBeVisible();

    await visitor.reload();
    await expect(visitor.getByText('Digite a senha geral')).toBeVisible();

    // 4. Admin removes the general password -> site is open again
    await page.getByRole('button', { name: 'Remover senha' }).click();
    await expect(page.getByText('Senha geral removida.')).toBeVisible();

    await visitor.reload();
    await expect(visitor.getByText('Reivindicar /qualquer-nota')).toBeVisible();

    await visitorCtx.close();
  });
});
