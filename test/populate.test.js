const { test } = require('node:test');
const assert = require('node:assert/strict');
const { popular, criarApi, FatalError } = require('../scripts/populate');

function fakeApi(initial = {}) {
  const db = { schools: [], courses: [], subjects: [], ...initial };
  return {
    db,
    async listar(type) {
      return [...db[type]];
    },
    async criar(type, dto) {
      if (dto.name === 'Inválida') throw new Error('dados inválidos');
      const item = { ...dto, _id: `${type}-${db[type].length}`, active: true };
      db[type].push(item);
      return item;
    },
  };
}

const dados = [
  {
    polo: 'Escola Superior de Tecnologia e Gestão',
    codigo_polo: 'ESTG',
    curso: 'Engenharia Informática',
    codigo_curso: 'EI',
    grau: 'Licenciatura',
    disciplinas: [{ nome: 'Programação', ano: 1, semestre: 1 }],
  },
];

test('cria na ordem correta e reutiliza numa segunda execução', async () => {
  const api = fakeApi();
  const result = await popular(dados, api, () => {});
  assert.equal(result.criados, 3);
  assert.equal(api.db.courses[0].schoolId, api.db.schools[0]._id);
  assert.equal(api.db.subjects[0].courseId, api.db.courses[0]._id);
  const again = await popular(dados, api, () => {});
  assert.equal(again.criados, 0);
  assert.equal(again.reutilizados, 3);
});

test('não reutiliza escola inativa e ignora descendentes', async () => {
  const api = fakeApi({
    schools: [{ _id: '1', name: dados[0].polo, code: 'ESTG', active: false }],
  });
  const result = await popular(dados, api, () => {});
  assert.equal(result.erros, 1);
  assert.equal(result.ignorados, 2);
  assert.equal(api.db.courses.length, 0);
});

test('continua após erro isolado de disciplina', async () => {
  const api = fakeApi();
  const sample = [
    {
      ...dados[0],
      disciplinas: [
        { nome: 'Inválida', ano: 1, semestre: 1 },
        ...dados[0].disciplinas,
      ],
    },
  ];
  const result = await popular(sample, api, () => {});
  assert.equal(result.erros, 1);
  assert.equal(api.db.subjects.length, 1);
});

test('interrompe em caso de falha de autenticação', async () => {
  const api = criarApi('http://localhost', 'token', async () => ({
    status: 401,
  }));
  await assert.rejects(() => popular(dados, api, () => {}), FatalError);
});

test('lê todas as páginas de listagens', async () => {
  const api = criarApi('http://localhost', 'token', async (url) => ({
    status: 200,
    ok: true,
    async json() {
      return { data: [url], meta: { totalPages: 2 } };
    },
  }));
  assert.equal((await api.listar('schools')).length, 2);
});
