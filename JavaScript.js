const storageKey = 'lockcard-dados';
let currentAccount = null;
let refreshTimer = null;
let selectedPropertyId = null;
let currentDevices = [];

document.addEventListener('DOMContentLoaded', () => {
  configurarAutenticacao();
  configurarNavegacao();
  configurarBuscas();
  configurarSeletorPropriedade();
  configurarFormularios();
  configurarAcoesDeTabela();
  configurarPortas();
  configurarEdicaoModal();
  configurarConta();
  document.getElementById('exportarRelatorio')?.addEventListener('click', exportarRelatorio);
});

function atualizarNomeUsuario() {
  const accountNameLabel = document.getElementById('accountNameLabel');
  if (accountNameLabel) {
    accountNameLabel.textContent = currentAccount?.name || 'Admin';
  }
}

function configurarConta() {
  const accountNameLabel = document.getElementById('accountNameLabel');
  const btnLogout = document.getElementById('btnLogout');
  const btnChangePassword = document.getElementById('btnChangePassword');
  const btnAccountProfile = document.getElementById('btnAccountProfile');
  const btnAbrirTrocaSenha = document.getElementById('btnAbrirTrocaSenha');
  const contaNome = document.getElementById('contaNome');
  const contaEmail = document.getElementById('contaEmail');
  const formSenha = document.getElementById('formSenha');
  const senhaErro = document.getElementById('senhaErro');

  const atualizarNomeConta = () => {
    const nome = currentAccount?.name || 'Admin';
    if (accountNameLabel) accountNameLabel.textContent = nome;
    if (contaNome) contaNome.value = nome;
    if (contaEmail) contaEmail.value = currentAccount?.email || '';
  };

  btnAccountProfile?.addEventListener('click', () => {
    atualizarNomeConta();
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalConta')).show();
  });

  btnChangePassword?.addEventListener('click', () => {
    senhaErro.textContent = '';
    formSenha.reset();
    const modalConta = bootstrap.Modal.getOrCreateInstance(document.getElementById('modalConta'));
    const modalSenha = bootstrap.Modal.getOrCreateInstance(document.getElementById('modalSenha'));
    modalConta.hide();
    modalSenha.show();
  });

  btnAbrirTrocaSenha?.addEventListener('click', () => {
    senhaErro.textContent = '';
    formSenha.reset();
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalConta')).hide();
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalSenha')).show();
  });

  formSenha?.addEventListener('submit', async event => {
    event.preventDefault();
    const senhaAtual = document.getElementById('senhaAtual').value;
    const novaSenha = document.getElementById('novaSenha').value;
    const confirmarSenha = document.getElementById('confirmarSenha').value;

    senhaErro.textContent = '';

    if (!senhaAtual || !novaSenha || !confirmarSenha) {
      senhaErro.textContent = 'Preencha todos os campos da senha.';
      return;
    }

    if (novaSenha.length < 6) {
      senhaErro.textContent = 'A nova senha deve ter pelo menos 6 caracteres.';
      return;
    }

    if (novaSenha !== confirmarSenha) {
      senhaErro.textContent = 'A confirmação da senha não confere.';
      return;
    }

    try {
      await api('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: senhaAtual, newPassword: novaSenha })
      });
      formSenha.reset();
      bootstrap.Modal.getOrCreateInstance(document.getElementById('modalSenha')).hide();
      alert('Senha alterada com sucesso!');
    } catch (error) {
      senhaErro.textContent = error.message;
    }
  });

  btnLogout?.addEventListener('click', async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
      currentAccount = null;
      selectedPropertyId = null;
      currentDevices = [];
      atualizarNomeUsuario();
      document.getElementById('authScreen').hidden = false;
      document.getElementById('appHeader').hidden = true;
      document.getElementById('appMain').hidden = true;
      document.getElementById('loginForm').reset();
      document.getElementById('registerForm').reset();
      if (refreshTimer) {
        clearInterval(refreshTimer);
        refreshTimer = null;
      }
      if (window.bootstrap) {
        bootstrap.Modal.getOrCreateInstance(document.getElementById('modalConta')).hide();
        bootstrap.Modal.getOrCreateInstance(document.getElementById('modalSenha')).hide();
      }
    } catch (error) {
      console.error(error);
    }
  });

  atualizarNomeConta();
}

async function showApp(account) {
  currentAccount = account;
  const authScreen = document.getElementById('authScreen');
  const appHeader = document.getElementById('appHeader');
  const appMain = document.getElementById('appMain');
  const accountNameLabel = document.getElementById('accountNameLabel');
  if (accountNameLabel) accountNameLabel.textContent = account.name;
  authScreen.hidden = true;
  appHeader.hidden = false;
  appMain.hidden = false;
  await carregarPropriedades();
  await atualizarAplicacao();
  if (!refreshTimer) refreshTimer = setInterval(atualizarAplicacao, 3000);
}

function configurarSeletorPropriedade() {
  const select = document.getElementById('propertySelector');
  if (!select || select.dataset.configured) return;
  select.dataset.configured = 'true';
  select.addEventListener('change', async () => {
    selectedPropertyId = select.value || null;
    await atualizarAplicacao();
  });
}

async function carregarPropriedades() {
  const select = document.getElementById('propertySelector');
  if (!select) return;

  try {
    const properties = await api('/api/properties');
    const previousId = selectedPropertyId;
    select.replaceChildren();
    properties.forEach(property => {
      const option = document.createElement('option');
      option.value = String(property.id);
      option.textContent = property.name;
      select.append(option);
    });

    const selected = properties.find(property => String(property.id) === previousId) || properties[0];
    selectedPropertyId = selected ? String(selected.id) : null;
    select.value = selectedPropertyId || '';
    select.disabled = properties.length === 0;
    if (!properties.length) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'Nenhuma propriedade disponível';
      select.append(option);
    }
  } catch (error) {
    selectedPropertyId = null;
    select.disabled = true;
    console.error('Não foi possível carregar as propriedades:', error);
  }
}

function configurarAutenticacao() {
  const authScreen = document.getElementById('authScreen');
  const appHeader = document.getElementById('appHeader');
  const appMain = document.getElementById('appMain');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const toggle = document.getElementById('toggleAuth');

  if (!loginForm || !registerForm || !toggle) return;

  api('/api/auth/me').then(result => {
    if (result.account) showApp(result.account);
  }).catch(() => {});

  toggle.addEventListener('click', () => {
    const registering = registerForm.hidden;
    loginForm.hidden = registering;
    registerForm.hidden = !registering;
    toggle.textContent = registering ? 'Já tenho uma conta' : 'Ainda não tenho uma conta';
  });
  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    try {
      const account = await api('/api/auth/login', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(loginForm))) });
      showApp(account);
    } catch (error) {
      document.getElementById('loginError').textContent = error.message;
    }
  });
  registerForm.addEventListener('submit', async event => {
    event.preventDefault();
    try {
      const account = await api('/api/auth/register', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(registerForm))) });
      showApp(account);
    } catch (error) {
      document.getElementById('registerError').textContent = error.message;
    }
  });
}

function api(url, options = {}) {
  let requestUrl = url;
  const parsedUrl = new URL(url, window.location.origin);
  const propertyScoped = /^\/api\/(users|cards|doors|accesses|devices)(\/|$)/.test(parsedUrl.pathname) ||
    parsedUrl.pathname === '/api/reports/summary';
  if (selectedPropertyId && propertyScoped) {
    parsedUrl.searchParams.set('propertyId', selectedPropertyId);
    requestUrl = `${parsedUrl.pathname}${parsedUrl.search}`;
  }

  return fetch(requestUrl, { headers: { 'Content-Type': 'application/json' }, ...options })
    .then(response => response.json().then(data => {
      if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a operação.');
      return data;
    }));
}

async function carregarDados() {
  try {
    const [users, cards, doors, accesses, devices] = await Promise.all([
      api('/api/users'), api('/api/cards'), api('/api/doors'), api('/api/accesses'), api('/api/devices')
    ]);
    renderizarUsuarios(users);
    renderizarCartoes(cards);
    currentDevices = devices;
    renderizarPortas(doors, cards, devices);
    renderizarAcessos(accesses);
  } catch (error) {
    console.error('Não foi possível carregar os dados:', error);
  }
}

async function carregarRelatorios() {
  try {
    atualizarGraficos(await api('/api/reports/summary'));
  } catch (error) {
    console.error('Não foi possível carregar os relatórios:', error);
  }
}

async function atualizarAplicacao() {
  await Promise.all([carregarDados(), carregarRelatorios()]);
}

const STATUS_PRESENTATION = {
  ativo: { label: 'Ativo', className: 'status-ativo' },
  inativo: { label: 'Inativo', className: 'status-inativo' }
};

const CARD_TYPE_PRESENTATION = {
  rfid: 'RFID',
  nfc: 'NFC'
};

function criarElemento(tagName, classNames = []) {
  const element = document.createElement(tagName);
  if (classNames.length) element.classList.add(...classNames);
  return element;
}

function criarCelula(valor) {
  const cell = criarElemento('td');
  cell.textContent = String(valor ?? '');
  return cell;
}

function criarBadgeStatus(status) {
  const key = String(status ?? '').trim().toLowerCase();
  const presentation = Object.prototype.hasOwnProperty.call(STATUS_PRESENTATION, key)
    ? STATUS_PRESENTATION[key]
    : null;
  const badge = criarElemento('span', [
    'status-badge',
    presentation?.className ?? 'status-desconhecido'
  ]);
  badge.textContent = presentation?.label ?? 'Status desconhecido';
  return badge;
}

function apresentarTipoCartao(type) {
  const key = String(type ?? '').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(CARD_TYPE_PRESENTATION, key)
    ? CARD_TYPE_PRESENTATION[key]
    : 'Tipo desconhecido';
}

function valorTipoCartaoPermitido(type) {
  const key = String(type ?? '').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(CARD_TYPE_PRESENTATION, key)
    ? CARD_TYPE_PRESENTATION[key]
    : '';
}

function criarBotaoAcao(classNames, iconClass, label) {
  const button = criarElemento('button', classNames);
  button.type = 'button';
  button.setAttribute('aria-label', label);

  const icon = criarElemento('i', iconClass);
  button.append(icon);
  return button;
}

function criarCelulaAcoes() {
  const cell = criarElemento('td');
  cell.append(
    criarBotaoAcao(
      ['btn', 'btn-sm', 'btn-outline-primary-lockcard', 'me-1'],
      ['bi', 'bi-pencil'],
      'Editar'
    ),
    criarBotaoAcao(
      ['btn', 'btn-sm', 'btn-outline-danger'],
      ['bi', 'bi-trash'],
      'Excluir'
    )
  );
  return cell;
}

function criarLinhaUsuario(user) {
  const row = criarElemento('tr');
  row.dataset.id = String(user.id ?? '');
  row.append(
    criarCelula(user.id),
    criarCelula(user.name),
    criarCelula(user.email),
    criarCelula(user.phone)
  );

  const statusCell = criarElemento('td');
  statusCell.append(criarBadgeStatus(user.status));
  row.append(statusCell, criarCelulaAcoes());
  return row;
}

function criarLinhaCartao(card, dateLabel = new Date(card.created_at).toLocaleDateString('pt-BR')) {
  const row = criarElemento('tr');
  row.dataset.id = String(card.id ?? '');
  row.append(
    criarCelula(card.identifier),
    criarCelula(card.user_name),
    criarCelula(apresentarTipoCartao(card.type)),
    criarCelula(card.door_name || 'Sem porta'),
    criarCelula(dateLabel)
  );

  const statusCell = criarElemento('td');
  statusCell.append(criarBadgeStatus(card.status));
  row.append(statusCell, criarCelulaAcoes());
  return row;
}

function adicionarLinhaUsuario(user) {
  document.getElementById('tabelaUsuarios')?.append(criarLinhaUsuario(user));
}

function adicionarLinhaCartao(card, dateLabel) {
  document.getElementById('tabelaCartoes')?.append(criarLinhaCartao(card, dateLabel));
}

function renderizarUsuarios(users) {
  const tbody = document.getElementById('tabelaUsuarios');
  if (!tbody) return;
  tbody.replaceChildren();
  users.forEach(user => tbody.append(criarLinhaUsuario(user)));
  document.getElementById('totalUsuarios').textContent = users.length;
}

function renderizarCartoes(cards) {
  const tbody = document.getElementById('tabelaCartoes');
  if (!tbody) return;
  tbody.replaceChildren();
  cards.forEach(card => tbody.append(criarLinhaCartao(card)));
  document.getElementById('totalCartoes').textContent = cards.length;
}

function renderizarPortas(doors, cards, devices) {
  document.getElementById('totalPortas').textContent = doors.length;
  const grid = document.querySelector('#portas .row.g-4');
  if (grid) {
    grid.replaceChildren();
    doors.forEach(door => {
      const linkedCard = cards.find(card => card.door_id === door.id);

      const colDiv = document.createElement('div');
      colDiv.className = 'col-md-4';
      colDiv.dataset.id = door.id;

      const cardDiv = document.createElement('div');
      cardDiv.className = 'card custom-card text-center';

      const cardBody = document.createElement('div');
      cardBody.className = 'card-body';

      const doorIcon = document.createElement('div');
      doorIcon.className = 'door-icon';
      const iconOpen = document.createElement('i');
      iconOpen.className = 'bi bi-door-open';
      doorIcon.append(iconOpen);

      const h4 = document.createElement('h4');
      h4.className = 'mt-3';
      h4.textContent = door.name;

      const p = document.createElement('p');
      p.className = 'text-muted';
      p.textContent = door.description;

      const small = document.createElement('small');
      small.className = 'text-muted d-block mb-3';
      small.textContent = linkedCard ? `Cartão: ${linkedCard.identifier}` : 'Nenhum cartão vinculado';

      const linkedDevice = devices.find(device => String(device.door_id) === String(door.id));
      const deviceStatus = document.createElement('small');
      deviceStatus.className = 'text-muted d-block mb-3';
      deviceStatus.textContent = linkedDevice
        ? `ESP32: ${linkedDevice.name} · ${linkedDevice.status}`
        : 'Sem dispositivo · Desconectada';

      const btnFlex = document.createElement('div');
      btnFlex.className = 'd-flex justify-content-center gap-2';

      const btnAbrir = document.createElement('button');
      btnAbrir.className = 'btn btn-sm btn-success btn-abrir-porta';
      btnAbrir.type = 'button';
      btnAbrir.dataset.door = door.name;
      btnAbrir.dataset.card = linkedCard ? linkedCard.identifier : '';
      const iconUnlock = document.createElement('i');
      iconUnlock.className = 'bi bi-unlock';
      btnAbrir.append(iconUnlock, document.createTextNode(' Abrir'));

      const btnEditar = document.createElement('button');
      btnEditar.className = 'btn btn-sm btn-outline-primary-lockcard';
      btnEditar.type = 'button';
      const iconPencil = document.createElement('i');
      iconPencil.className = 'bi bi-pencil';
      btnEditar.append(iconPencil, document.createTextNode(' Editar'));

      btnFlex.append(btnAbrir, btnEditar);
      cardBody.append(doorIcon, h4, p, small, deviceStatus, btnFlex);
      cardDiv.append(cardBody);
      colDiv.append(cardDiv);
      grid.append(colDiv);
    });
  }

  const selects = [document.getElementById('cartaoPorta'), document.getElementById('edicaoPorta')];
  selects.forEach(select => {
    if (select) {
      select.replaceChildren();
      const defaultOpt = document.createElement('option');
      defaultOpt.value = '';
      defaultOpt.textContent = 'Selecione uma porta';
      select.append(defaultOpt);
      doors.forEach(door => {
        const opt = document.createElement('option');
        opt.value = door.id;
        opt.textContent = door.name;
        select.append(opt);
      });
    }
  });
  preencherSelecaoDispositivos(
    document.getElementById('portaDispositivo'),
    devices
  );
  configurarPortas(document);
}

function preencherSelecaoDispositivos(select, devices, doorId = null) {
  if (!select) return;
  const previousValue = select.value;
  select.replaceChildren();

  const noDevice = document.createElement('option');
  noDevice.value = '';
  noDevice.textContent = 'Sem dispositivo';
  select.append(noDevice);

  devices.forEach(device => {
    const option = document.createElement('option');
    option.value = String(device.id);
    const assignedElsewhere = device.door_id != null && String(device.door_id) !== String(doorId);
    option.disabled = assignedElsewhere;
    option.textContent = `${device.name} · ${device.status}${assignedElsewhere ? ` · vinculado a ${device.door_name || 'outra porta'}` : ''}`;
    select.append(option);
  });

  if ([...select.options].some(option => option.value === previousValue)) {
    select.value = previousValue;
  }
}

function renderizarAcessos(accesses) {
  const tbody = document.getElementById('tabelaAcessos');
  const recent = document.getElementById('ultimosAcessos');

  if (tbody) {
    tbody.replaceChildren();
    accesses.forEach(access => {
      const tr = document.createElement('tr');

      const tdDate = document.createElement('td');
      tdDate.textContent = formatarData(access.created_at);

      const tdUser = document.createElement('td');
      tdUser.textContent = access.user_name;

      const tdCard = document.createElement('td');
      tdCard.textContent = access.card;

      const tdDoor = document.createElement('td');
      tdDoor.textContent = access.door;

      const tdType = document.createElement('td');
      tdType.textContent = access.type;

      const tdStatus = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = `badge ${access.status === 'Permitido' ? 'bg-success' : 'bg-danger'}`;
      badge.textContent = access.status;
      tdStatus.append(badge);

      tr.append(tdDate, tdUser, tdCard, tdDoor, tdType, tdStatus);
      tbody.append(tr);
    });
  }

  if (recent) {
    recent.replaceChildren();
    accesses.slice(0, 5).forEach(access => {
      const item = document.createElement('div');
      item.className = 'list-group-item d-flex justify-content-between align-items-center';

      const divInfo = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = access.user_name;
      const br = document.createElement('br');
      const small = document.createElement('small');
      small.className = 'text-muted';
      small.textContent = `${access.door} - ${formatarHora(access.created_at)}`;

      divInfo.append(strong, br, small);

      const badge = document.createElement('span');
      badge.className = `badge ${access.status === 'Permitido' ? 'bg-success' : 'bg-danger'}`;
      badge.textContent = access.status;

      item.append(divInfo, badge);
      recent.append(item);
    });
  }

  document.getElementById('totalAcessos').textContent = accesses.length;
}

function formatarData(value) { return new Date(value).toLocaleString('pt-BR'); }
function formatarHora(value) { return new Date(value).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }

function configurarNavegacao() {
  const navLinks = document.querySelectorAll('.sidebar .nav-link');
  const headerLinks = document.querySelectorAll('.navbar-nav .nav-link');
  const abrirSecao = sectionId => {
    document.querySelectorAll('.content-section').forEach(section => {
      section.style.display = section.id === sectionId ? 'block' : 'none';
    });
    navLinks.forEach(link => link.classList.toggle('active', link.dataset.section === sectionId));
    headerLinks.forEach(link => link.classList.toggle('active', link.getAttribute('href') === `#${sectionId}`));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  navLinks.forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    abrirSecao(link.dataset.section);
  }));
  headerLinks.forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    abrirSecao(link.getAttribute('href').slice(1));
  }));
}

function configurarBuscas() {
  document.querySelectorAll('[data-search-table]').forEach(input => {
    input.addEventListener('input', () => {
      const section = document.getElementById(input.dataset.searchTable);
      const termo = input.value.trim().toLocaleLowerCase('pt-BR');
      section?.querySelectorAll('tbody tr').forEach(row => {
        row.hidden = !row.textContent.toLocaleLowerCase('pt-BR').includes(termo);
      });
    });
  });
}

function configurarFormularios() {
  document.getElementById('formUsuario')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const nome = form.querySelector('input[type="text"]').value.trim();
    const email = form.querySelector('input[type="email"]').value.trim();
    const telefone = form.querySelector('input[type="tel"]').value.trim();
    const status = form.querySelector('select').value;
    if (!nome || !email || !telefone) return;
    let saved;
    try { saved = await api('/api/users', { method: 'POST', body: JSON.stringify({ name: nome, email, phone: telefone, status }) }); }
    catch (error) { alert(error.message); return; }
    adicionarLinhaUsuario({
      id: saved.id,
      name: nome,
      email,
      phone: telefone,
      status
    });
    fecharModal(form);
  });

  document.getElementById('formCartao')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const id = form.querySelector('#cartaoId').value.trim();
    const usuario = form.querySelector('#cartaoUsuario').value.trim();
    const tipo = form.querySelector('#cartaoTipo').value.toUpperCase();
    const portaId = form.querySelector('#cartaoPorta').value;
    if (!id || !usuario || !portaId) return;
    let saved;
    try { saved = await api('/api/cards', { method: 'POST', body: JSON.stringify({ identifier: id, userName: usuario, type: tipo, doorId: portaId }) }); }
    catch (error) { alert(error.message); return; }
    const portaSelecionada = form.querySelector('#cartaoPorta');
    adicionarLinhaCartao({
      id: saved.id,
      identifier: id,
      user_name: usuario,
      type: tipo,
      door_name: portaSelecionada.selectedOptions[0]?.textContent ?? 'Sem porta',
      status: 'ativo'
    }, new Date().toLocaleDateString('pt-BR'));
    fecharModal(form);
  });

  document.getElementById('formPorta')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const nome = form.querySelector('#portaNome').value.trim();
    const descricao = form.querySelector('#portaDescricao').value.trim();
    const deviceId = form.querySelector('#portaDispositivo').value || null;
    if (!nome || !descricao) return;
    let saved;
    try { saved = await api('/api/doors', { method: 'POST', body: JSON.stringify({ name: nome, description: descricao, deviceId }) }); }
    catch (error) { alert(error.message); return; }

    const porta = document.createElement('div');
    porta.className = 'col-md-4';
    porta.dataset.id = saved.id;

    const cardDiv = document.createElement('div');
    cardDiv.className = 'card custom-card text-center';

    const cardBody = document.createElement('div');
    cardBody.className = 'card-body';

    const doorIcon = document.createElement('div');
    doorIcon.className = 'door-icon';
    const iconOpen = document.createElement('i');
    iconOpen.className = 'bi bi-door-open';
    doorIcon.append(iconOpen);

    const h4 = document.createElement('h4');
    h4.className = 'mt-3';
    h4.textContent = nome;

    const p = document.createElement('p');
    p.className = 'text-muted';
    p.textContent = descricao;

    const btnFlex = document.createElement('div');
    btnFlex.className = 'd-flex justify-content-center gap-2';

    const btnAbrir = document.createElement('button');
    btnAbrir.className = 'btn btn-sm btn-success btn-abrir-porta';
    btnAbrir.type = 'button';
    btnAbrir.dataset.door = nome;
    const iconUnlock = document.createElement('i');
    iconUnlock.className = 'bi bi-unlock';
    btnAbrir.append(iconUnlock, document.createTextNode(' Abrir'));

    const btnEditar = document.createElement('button');
    btnEditar.className = 'btn btn-sm btn-outline-primary-lockcard';
    btnEditar.type = 'button';
    btnEditar.textContent = 'Editar';

    btnFlex.append(btnAbrir, btnEditar);
    cardBody.append(doorIcon, h4, p, btnFlex);
    cardDiv.append(cardBody);
    porta.append(cardDiv);

    document.querySelector('#portas .row.g-4')?.appendChild(porta);
    configurarPortas(porta);
    fecharModal(form);
    await carregarDados();
  });
}

function configurarAcoesDeTabela() {
  document.querySelectorAll('tbody').forEach(tbody => tbody.addEventListener('click', async event => {
    const button = event.target.closest('button');
    const row = button?.closest('tr');
    if (!button || !row) return;
    const sectionId = row.closest('.content-section')?.id;
    const resource = { usuarios: 'users', cartoes: 'cards' }[sectionId];
    if (button.classList.contains('btn-outline-danger')) {
      if (confirm('Deseja excluir este registro?')) {
        if (resource && row.dataset.id) await api(`/api/${resource}/${row.dataset.id}`, { method: 'DELETE' });
        row.remove();
      }
      return;
    }
    if (button.classList.contains('btn-outline-primary-lockcard')) {
      abrirEdicao(resource, row.dataset.id, [...row.querySelectorAll('td')]);
    }
  }));
}

function configurarEdicaoModal() {
  document.getElementById('formEdicao')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const type = form.querySelector('#edicaoTipo').value;
    const id = form.querySelector('#edicaoId').value;
    const status = form.querySelector('#edicaoStatus').value;
    const errorContainer = document.getElementById('edicaoErro');

    if (errorContainer) errorContainer.textContent = '';

    if (type === 'users' || type === 'cards') {
      if (!['ativo', 'inativo'].includes(status)) {
        if (errorContainer) errorContainer.textContent = 'Selecione um status válido (Ativo ou Inativo).';
        return;
      }
    } else {
      if (!['aberta', 'fechada'].includes(status)) {
        if (errorContainer) errorContainer.textContent = 'Selecione um status válido (Aberta ou Fechada).';
        return;
      }
    }

    let cardType = '';
    if (type === 'cards') {
      cardType = form.querySelector('#edicaoTipoCartao').value;
      if (!['RFID', 'NFC'].includes(cardType)) {
        if (errorContainer) errorContainer.textContent = 'Selecione um tipo de cartão válido (RFID ou NFC).';
        return;
      }
    }

    const payload = type === 'users'
      ? { name: form.querySelector('#edicaoNome').value.trim(), email: form.querySelector('#edicaoEmail').value.trim(), phone: form.querySelector('#edicaoTelefone').value.trim(), status }
      : type === 'cards'
        ? { identifier: form.querySelector('#edicaoIdentificador').value.trim(), userName: form.querySelector('#edicaoUsuario').value.trim(), type: cardType, doorId: form.querySelector('#edicaoPorta').value, status }
        : { name: form.querySelector('#edicaoNome').value.trim(), description: form.querySelector('#edicaoDescricao').value.trim(), status, deviceId: form.querySelector('#edicaoDispositivo').value || null };
    try {
      await api(`/api/${type}/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      bootstrap.Modal.getOrCreateInstance(document.getElementById('modalEdicao')).hide();
      await carregarDados();
    } catch (error) {
      if (errorContainer) errorContainer.textContent = error.message;
    }
  });
}

function abrirEdicao(type, id, cells) {
  if (!id) return;
  const form = document.getElementById('formEdicao');
  const groups = ['edicaoNomeGrupo', 'edicaoEmailGrupo', 'edicaoTelefoneGrupo', 'edicaoIdentificadorGrupo', 'edicaoUsuarioGrupo', 'edicaoTipoCartaoGrupo', 'edicaoPortaGrupo', 'edicaoDescricaoGrupo', 'edicaoDispositivoGrupo'];
  groups.forEach(group => { document.getElementById(group).hidden = true; });
  form.reset();
  form.querySelector('#edicaoId').value = id;
  form.querySelector('#edicaoTipo').value = type;
  document.getElementById('edicaoErro').textContent = '';
  if (type === 'users') {
    ['edicaoNomeGrupo', 'edicaoEmailGrupo', 'edicaoTelefoneGrupo'].forEach(group => { document.getElementById(group).hidden = false; });
    form.querySelector('#edicaoNome').value = cells[1].textContent.trim();
    form.querySelector('#edicaoEmail').value = cells[2].textContent.trim();
    form.querySelector('#edicaoTelefone').value = cells[3].textContent.trim();
    form.querySelector('#edicaoStatus').value = cells[4].textContent.trim().toLowerCase();
  } else if (type === 'cards') {
    ['edicaoIdentificadorGrupo', 'edicaoUsuarioGrupo', 'edicaoTipoCartaoGrupo', 'edicaoPortaGrupo'].forEach(group => { document.getElementById(group).hidden = false; });
    form.querySelector('#edicaoIdentificador').value = cells[0].textContent.trim();
    form.querySelector('#edicaoUsuario').value = cells[1].textContent.trim();
    form.querySelector('#edicaoTipoCartao').value = valorTipoCartaoPermitido(cells[2].textContent);
    form.querySelector('#edicaoPorta').value = [...form.querySelector('#edicaoPorta').options].find(option => option.textContent.trim() === cells[3].textContent.trim())?.value || '';
    form.querySelector('#edicaoStatus').value = cells[5].textContent.trim().toLowerCase();
  } else {
    ['edicaoNomeGrupo', 'edicaoDescricaoGrupo', 'edicaoDispositivoGrupo'].forEach(group => { document.getElementById(group).hidden = false; });
    form.querySelector('#edicaoNome').value = cells[0].textContent.trim();
    form.querySelector('#edicaoDescricao').value = cells[1].textContent.trim();
    form.querySelector('#edicaoStatus').value = 'fechada';
    const device = currentDevices.find(item => String(item.door_id) === String(id));
    preencherSelecaoDispositivos(form.querySelector('#edicaoDispositivo'), currentDevices, id);
    form.querySelector('#edicaoDispositivo').value = device ? String(device.id) : '';
  }
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modalEdicao')).show();
}

function configurarPortas(root = document) {
  root.querySelectorAll('.btn-abrir-porta').forEach(button => {
    const doorId = button.closest('.col-md-4')?.dataset.id;
    const linkedDevices = currentDevices.filter(
      device => String(device.door_id) === String(doorId)
    );
    const canOpen = linkedDevices.length === 1 &&
      linkedDevices[0].status === 'online';

    button.disabled = !canOpen;
    button.classList.toggle('btn-success', canOpen);
    button.classList.toggle('btn-secondary', !canOpen);
    button.classList.remove('btn-danger');
    button.title = canOpen
      ? 'Solicitar abertura remota'
      : 'Disponível quando houver exatamente um ESP32 online';
    const icon = document.createElement('i');
    icon.className = canOpen ? 'bi bi-unlock' : 'bi bi-lock';
    button.replaceChildren(
      icon,
      document.createTextNode(canOpen ? ' Abrir' : ' Indisponível')
    );

    if (!button.dataset.aberturaConfigurada) {
      button.dataset.aberturaConfigurada = 'true';
      button.addEventListener('click', async () => {
        const currentDoorId = button.closest('.col-md-4')?.dataset.id;
        if (!currentDoorId || button.disabled) return;

        button.disabled = true;
        button.title = 'Enviando solicitação...';
        try {
          await api(`/api/doors/${currentDoorId}/open`, { method: 'POST' });
          alert('Solicitação de abertura enviada ao ESP32.');
        } catch (error) {
          alert(error.message);
        } finally {
          const currentLinkedDevices = currentDevices.filter(
            device => String(device.door_id) === String(currentDoorId)
          );
          button.disabled = currentLinkedDevices.length !== 1 ||
            currentLinkedDevices[0].status !== 'online';
          button.title = button.disabled
            ? 'Disponível quando houver exatamente um ESP32 online'
            : 'Solicitar abertura remota';
        }
      });
    }
  });
  root.querySelectorAll('#portas .btn-outline-primary-lockcard').forEach(button => {
    if (button.dataset.edicaoConfigurada) return;
    button.dataset.edicaoConfigurada = 'true';
    button.addEventListener('click', async () => {
      const card = button.closest('.col-md-4');
      const id = card?.dataset.id;
      const title = card?.querySelector('h4');
      const description = card?.querySelector('.text-muted');
      if (!id || !title || !description) return;
      abrirEdicao('doors', id, [title, description]);
    });
  });
}

function fecharModal(form) {
  form.reset();
  const modal = form.closest('.modal');
  if (window.bootstrap && modal) bootstrap.Modal.getOrCreateInstance(modal).hide();
}

function exportarRelatorio() {
  const rows = [...document.querySelectorAll('#acessos table tr')];
  const csv = rows.map(row => [...row.querySelectorAll('th, td')].map(cell => `"${cell.textContent.trim().replaceAll('"', '""')}"`).join(';')).join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' }));
  link.download = 'relatorio-lockcard.csv';
  link.click();
  URL.revokeObjectURL(link.href);
}

function escapeHtml(value) {
  return value.replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
}

const charts = {};

function atualizarGraficos(summary) {
  if (typeof Chart === 'undefined') return;
  Object.values(charts).forEach(chart => chart.destroy());
  const horas = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, '0')}:00`);
  const acessosPorHora = Object.fromEntries(summary.byHour.map(item => [item.hour, item.total]));
  const criar = (id, type, labels, data, backgroundColor, options = {}) => {
    const canvas = document.getElementById(id);
    if (!canvas) return;
    charts[id] = new Chart(canvas, { type, data: { labels, datasets: [{ label: 'Acessos', data, backgroundColor, borderColor: backgroundColor, borderWidth: 2, tension: 0.35, fill: type === 'line' }] }, options: { responsive: true, maintainAspectRatio: true, plugins: { legend: { display: type === 'doughnut' } }, scales: type === 'doughnut' ? {} : { y: { beginAtZero: true }, x: { grid: { display: false } } }, ...options } });
  };
  criar('acessosChart', 'line', horas, horas.map((_, hour) => acessosPorHora[hour] || 0), '#00B5B8');
  criar('usuariosChart', 'bar', summary.byUser.map(item => item.name), summary.byUser.map(item => item.total), '#8B5CF6');
  criar('portasChart', 'doughnut', summary.byDoor.map(item => item.name), summary.byDoor.map(item => item.total), ['#00CED1', '#40E0D0', '#8B5CF6', '#A78BFA', '#C4B5FD']);
  criar('origemChart', 'doughnut', summary.bySource.map(item => item.source === 'app' ? 'App' : 'Site'), summary.bySource.map(item => item.total), ['#00B5B8', '#8B5CF6']);
}
