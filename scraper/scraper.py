import argparse
import json
import re
import sys
import time
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup

URL_LISTAGEM = "https://www.ipvc.pt/estudar/estudar-no-ipvc/cursos/licenciaturas/"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; IPVC-course-scraper/1.0)"}

# Siglas das escolas publicadas pelo IPVC.
CODIGOS_POLOS = {
    "Escola Superior de Educação": "ESE",
    "Escola Superior Agrária": "ESA",
    "Escola Superior de Tecnologia e Gestão": "ESTG",
    "Escola Superior de Saúde": "ESS",
    "Escola Superior de Ciências Empresariais": "ESCE",
    "Escola Superior de Desporto e Lazer": "ESDL",
}

# Siglas internas, compatíveis com o modelo da aplicação; não são códigos DGES.
CODIGOS_CURSOS = {
    "Artes e Cinema Digital": "ACD",
    "Artes Plásticas e Tecnologias Artísticas": "APTA",
    "Educação Básica": "EB",
    "Educação Social Gerontológica": "ESG",
    "Gerontologia": "GER",
    "Agronomia": "AGR",
    "Biotecnologia": "BIO",
    "Enfermagem Veterinária": "EV",
    "Engenharia de Biossistemas": "EBS",
    "Engenharia do Ambiente e Geoinformática": "EAG",
    "Design de Ambientes": "DA",
    "Design do Produto": "DP",
    "Engenharia Alimentar": "EA",
    "Engenharia Civil e do Ambiente": "ECA",
    "Engenharia da Computação Gráfica e Multimédia": "ECGM",
    "Engenharia de Redes e Sistemas de Computadores": "ERSC",
    "Engenharia Informática": "EI",
    "Engenharia Mecânica": "EM",
    "Engenharia Mecatrónica": "EMT",
    "Gastronomia e Artes Culinárias": "GAC",
    "Gestão": "GES",
    "Tecnologia Alimentar e Nutrição": "TAN",
    "Turismo": "TUR",
    "Enfermagem": "ENF",
    "Fisioterapia": "FIS",
    "Contabilidade e Fiscalidade": "CF",
    "Gestão da Distribuição e Logística": "GDL",
    "Marketing e Comunicação Empresariais": "MCE",
    "Organização e Gestão Empresariais": "OGE",
    "Animação Desportiva e Turismo Ativo": "ADTA",
    "Desporto e Lazer": "DL",
}


def obter_pagina(url, verificar_certificado=True):
    resposta = requests.get(url, headers=HEADERS, timeout=30, verify=verificar_certificado)
    resposta.raise_for_status()
    resposta.encoding = "utf-8"
    return BeautifulSoup(resposta.text, "html.parser")


def extrair_plano_estudos(url_curso, verificar_certificado=True):
    soup = obter_pagina(url_curso, verificar_certificado)
    disciplinas = []
    for tabela in soup.find_all("table"):
        cabecalhos = [th.get_text(" ", strip=True) for th in tabela.select("thead th")]
        if "Unidade Curricular" not in cabecalhos:
            continue
        legenda = tabela.find("caption")
        texto_legenda = legenda.get_text(" ", strip=True) if legenda else ""
        ano_encontrado = re.search(r"\d+\s*[º°.]?\s*Ano", texto_legenda, re.IGNORECASE)
        ano = int(re.search(r"\d+", ano_encontrado.group(0)).group()) if ano_encontrado else None
        for linha in tabela.select("tbody tr"):
            nome_celula = linha.find("th")
            colunas = linha.find_all("td")
            if not nome_celula or len(colunas) < 4:
                continue
            # Algumas páginas colocam os elementos td dentro do th no HTML.
            nome = " ".join(t.strip() for t in nome_celula.find_all(string=True, recursive=False) if t.strip())
            if nome:
                semestre_texto = colunas[1].get_text(" ", strip=True)
                semestre = {"S1": 1, "S2": 2, "A": 1}.get(semestre_texto)
                if semestre is None or ano is None:
                    print(
                        f"Aviso: ano ou semestre não suportado para {nome}: "
                        f"ano={texto_legenda!r}, semestre={semestre_texto!r}.",
                        file=sys.stderr,
                    )
                disciplinas.append({
                    "nome": nome,
                    "ano": ano,
                    "semestre": semestre,
                    **({"semestre_original": semestre_texto} if semestre is None else {}),
                })
    return disciplinas


def extrair_cursos_licenciatura(verificar_certificado=True):
    soup = obter_pagina(URL_LISTAGEM, verificar_certificado)
    resultado = []
    vistos = set()
    for bloco in soup.select(".school-grid-inner"):
        titulo = bloco.select_one(".school-title")
        escola = titulo.get_text(" ", strip=True) if titulo else ""
        if not escola:
            raise ValueError("Escola sem nome na listagem.")
        if escola not in CODIGOS_POLOS:
            raise ValueError(f"Escola sem código definido: {escola!r}")
        for link in bloco.select(".courses-box a[href]"):
            href = urljoin(URL_LISTAGEM, link["href"])
            endereco = urlparse(href)
            if endereco.scheme != "https" or endereco.hostname not in ("www.ipvc.pt", "ipvc.pt") or not endereco.path.startswith("/cursos/"):
                continue
            chave = (escola, endereco.path.rstrip("/"))
            if chave in vistos:
                continue
            vistos.add(chave)
            titulo_curso = link.select_one(".link-001__title")
            nome = titulo_curso.get_text(" ", strip=True) if titulo_curso else link.get_text(" ", strip=True)
            if nome not in CODIGOS_CURSOS:
                raise ValueError(f"Curso sem código definido: {nome!r}")
            print(f"A extrair: {nome} ({escola})", flush=True)
            disciplinas = extrair_plano_estudos(href, verificar_certificado)
            if not disciplinas:
                print(f"Aviso: não foram encontradas disciplinas para {nome}.", file=sys.stderr)
            resultado.append({"polo": escola, "codigo_polo": CODIGOS_POLOS[escola],
                              "grau": "Licenciatura", "curso": nome,
                              "codigo_curso": CODIGOS_CURSOS[nome],
                              "disciplinas": disciplinas})
            time.sleep(1)
    if not resultado:
        raise ValueError("Não foram encontrados cursos na página de licenciaturas.")
    with open("unipvc_dados.json", "w", encoding="utf-8") as ficheiro:
        json.dump(resultado, ficheiro, ensure_ascii=False, indent=2)
    print(f"Concluído! Extraídos {len(resultado)} cursos.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Extrai as licenciaturas e os planos de estudos do IPVC.")
    parser.add_argument("--inseguro", action="store_true", help="Desativa a validação do certificado HTTPS (não recomendado).")
    args = parser.parse_args()
    if args.inseguro:
        import urllib3
        urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)
        print("Aviso: a validação do certificado HTTPS está desativada.", file=sys.stderr)
    try:
        extrair_cursos_licenciatura(not args.inseguro)
    except (requests.RequestException, ValueError) as erro:
        print(f"Erro ao extrair dados: {erro}", file=sys.stderr)
        if isinstance(erro, requests.exceptions.SSLError):
            print("Verifica os certificados do sistema ou usa --inseguro, assumindo os riscos.", file=sys.stderr)
        sys.exit(1)
