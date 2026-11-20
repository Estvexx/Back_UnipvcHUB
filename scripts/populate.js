const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const normalizar = (value) =>
  String(value ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

class FatalError extends Error {}

function criarApi(baseUrl, token, fetchFn = fetch) {
  async function pedido(route, options = {}) {
    let response;
    try {
      response = await fetchFn(`${baseUrl}${route}`, {
        ...options,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(30000),
      });
    } catch {
      throw new FatalError(
        'Não foi possível contactar a API. Verifica se o backend está ligado.',
      );
    }
    if ([401, 403].includes(response.status)) {
      throw new FatalError(
        `Autenticação ou permissões inválidas (HTTP ${response.status}). Verifica o token de administrador.`,
      );
    }
    if (response.status >= 500) {
      throw new FatalError(
        `A API devolveu um erro de servidor (HTTP ${response.status}).`,
      );
    }
    let body;
    try {
      body = await response.json();
    } catch {
      throw new FatalError('A API devolveu uma resposta inválida.');
    }
    if (!response.ok) {
      const message = Array.isArray(body.message)
        ? body.message.join('; ')
        : body.message;
      throw new Error(
        `HTTP ${response.status}: ${message || 'pedido rejeitado'}`,
      );
    }
    return body;
  }

  return {
    async listar(tipo) {
      const result = [];
      for (let page = 1; ; page++) {
        const response = await pedido(`/${tipo}/all?page=${page}&limit=100`);
        if (
          !Array.isArray(response.data) ||
          !Number.isInteger(response.meta?.totalPages)
        ) {
          throw new FatalError(`Resposta de listagem inválida para ${tipo}.`);
        }
        result.push(...response.data);
        if (page >= response.meta.totalPages) return result;
      }
    },
    criar(tipo, data) {
      return pedido(`/${tipo}`, { method: 'POST', body: JSON.stringify(data) });
    },
  };
}

async function popular(dados, api, reportar = console.log) {
  if (!Array.isArray(dados))
    throw new FatalError('O JSON deve conter uma lista de cursos.');
  const schools = await api.listar('schools');
  const courses = await api.listar('courses');
  const subjects = await api.listar('subjects');
  const contagem = { criados: 0, reutilizados: 0, erros: 0, ignorados: 0 };
  const erros = [];
  const erro = (descricao, error) => {
    contagem.erros++;
    erros.push(`${descricao}: ${error.message}`);
  };

  async function obter(tipo, registos, dto, candidatos, compativel) {
    const encontrados = registos.filter(candidatos);
    if (encontrados.length) {
      if (
        encontrados.length !== 1 ||
        !encontrados[0].active ||
        !compativel(encontrados[0])
      ) {
        throw new Error('conflito com registo existente ou inativo');
      }
      contagem.reutilizados++;
      return encontrados[0];
    }
    const criado = await api.criar(tipo, dto);
    if (!criado?._id)
      throw new FatalError(`A API não devolveu o ID de ${tipo}.`);
    registos.push(criado);
    contagem.criados++;
    return criado;
  }

  try {
    for (const item of dados) {
      const disciplinas = Array.isArray(item?.disciplinas)
        ? item.disciplinas
        : [];
      if (
        !item ||
        typeof item !== 'object' ||
        !Array.isArray(item.disciplinas)
      ) {
        erro(
          'Curso inválido',
          new Error('estrutura ou lista de disciplinas inválida'),
        );
        continue;
      }
      let school;
      try {
        const dto = { name: item.polo, code: item.codigo_polo };
        school = await obter(
          'schools',
          schools,
          dto,
          (s) =>
            normalizar(s.name) === normalizar(dto.name) ||
            normalizar(s.code) === normalizar(dto.code),
          (s) =>
            normalizar(s.name) === normalizar(dto.name) &&
            normalizar(s.code) === normalizar(dto.code),
        );
      } catch (e) {
        if (e instanceof FatalError) throw e;
        erro(`Polo ${item.polo}`, e);
        contagem.ignorados += 1 + disciplinas.length;
        continue;
      }
      let course;
      try {
        const dto = {
          name: item.curso,
          code: item.codigo_curso,
          schoolId: school._id,
          degree: item.grau,
        };
        course = await obter(
          'courses',
          courses,
          dto,
          (c) =>
            normalizar(c.code) === normalizar(dto.code) ||
            (String(c.schoolId) === String(dto.schoolId) &&
              normalizar(c.name) === normalizar(dto.name)),
          (c) =>
            normalizar(c.name) === normalizar(dto.name) &&
            normalizar(c.code) === normalizar(dto.code) &&
            String(c.schoolId) === String(dto.schoolId) &&
            c.degree === dto.degree,
        );
      } catch (e) {
        if (e instanceof FatalError) throw e;
        erro(`Curso ${item.curso}`, e);
        contagem.ignorados += disciplinas.length;
        continue;
      }
      for (const disciplina of disciplinas) {
        try {
          const dto = {
            name: disciplina?.nome,
            courseId: course._id,
            curricularYear: disciplina?.ano,
            semester: disciplina?.semestre,
          };
          await obter(
            'subjects',
            subjects,
            dto,
            (s) =>
              String(s.courseId) === String(dto.courseId) &&
              normalizar(s.name) === normalizar(dto.name),
            (s) =>
              s.curricularYear === dto.curricularYear &&
              s.semester === dto.semester,
          );
        } catch (e) {
          if (e instanceof FatalError) throw e;
          erro(`Disciplina ${disciplina?.nome} (${item.curso})`, e);
        }
      }
    }
  } finally {
    reportar(
      `Criados: ${contagem.criados}; reutilizados: ${contagem.reutilizados}; erros: ${contagem.erros}; dependentes ignorados: ${contagem.ignorados}.`,
    );
    for (const detalhe of erros) reportar(`- ${detalhe}`);
  }
  return { ...contagem, detalhes: erros };
}

async function main() {
  const envPath = path.join(root, '.env');
  if (fs.existsSync(envPath)) process.loadEnvFile(envPath);
  const token = process.env.POPULATE_ADMIN_TOKEN?.trim();
  if (!token)
    throw new FatalError(
      'Preenche POPULATE_ADMIN_TOKEN no .env com um token de administrador.',
    );
  const dados = JSON.parse(
    fs.readFileSync(path.join(root, 'scraper', 'unipvc_dados.json'), 'utf8'),
  );
  const port = process.env.PORT || '3000';
  const resultado = await popular(
    dados,
    criarApi(`http://localhost:${port}`, token),
  );
  if (resultado.erros) process.exitCode = 1;
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`Importação interrompida: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { criarApi, popular, FatalError };
