#!/usr/bin/env python3
"""Gera os áudios dos professores (voz neural Piper, pt-BR) em public/audio.

Uso: npm run audio:gerar   (ou: python3 tools/audio/gerar-audio.py <falas.json> <pasta-com-modelos-piper>)
- falas.json: lista JSON [{"p":"torre","t":"texto"}] gerada por tools/audio/enumerar-falas.ts (todas as falas do app)
- modelos: precisa de pt_BR-faber-medium.onnx (+ .json)  (https://huggingface.co/rhasspy/piper-voices)
A chave do arquivo é o mesmo hash FNV-1a de src/features/audio/voz.ts (chaveFala).
"""
import json, os, subprocess, sys, tempfile, wave
from piper import PiperVoice

def chave(prof, texto):
    h = 0x811C9DC5
    b = (prof + '|' + texto).encode('utf-16-le')
    for i in range(0, len(b), 2):  # charCodeAt = unidades UTF-16
        h ^= int.from_bytes(b[i:i + 2], 'little')
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f'{h:08x}'

# ajustes de cada personagem: velocidade da fala e tom (fator aplicado com ffmpeg)
VOZES = {
    'torre': {'length': 1.08, 'tom': 1.0},    # calmo, um pouco mais lento
    'fischer': {'length': 0.92, 'tom': 1.14},  # mais rápido e mais agudo
}

def main():
    falas_path, modelos = sys.argv[1], sys.argv[2]
    voz = PiperVoice.load(os.path.join(modelos, 'pt_BR-faber-medium.onnx'))
    sr = voz.config.sample_rate
    unicas = {}
    for linha in open(falas_path, encoding='utf-8'):
        linha = linha.strip()
        if linha:
            for f in json.loads(linha):
                unicas[(f['p'], f['t'])] = 1
    # o app só toca o que está no índice: apaga áudios de falas que não existem mais
    validas = {chave(p, t) for (p, t) in unicas}
    for prof in ('torre', 'fischer'):
        pasta = f'public/audio/{prof}'
        if os.path.isdir(pasta):
            for nome in os.listdir(pasta):
                if nome.endswith('.ogg') and nome[:-4] not in validas:
                    os.remove(os.path.join(pasta, nome))
    out = 'public/audio'
    indice = []
    from piper import SynthesisConfig
    for (p, t) in sorted(unicas):
        k = chave(p, t)
        os.makedirs(f'{out}/{p}', exist_ok=True)
        destino = f'{out}/{p}/{k}.ogg'
        indice.append(k)
        if os.path.exists(destino):
            continue
        cfg = VOZES[p]
        with tempfile.NamedTemporaryFile(suffix='.wav') as tmp:
            with wave.open(tmp.name, 'wb') as w:
                voz.synthesize_wav(t, w, syn_config=SynthesisConfig(length_scale=cfg['length']))
            filtro = f"asetrate={int(sr*cfg['tom'])},aresample=22050,atempo={1/cfg['tom']:.4f}" if cfg['tom'] != 1.0 else 'anull'
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp.name, '-af', filtro, '-ac', '1', '-c:a', 'libopus', '-b:a', '24k', destino], check=True)
    json.dump(sorted(set(indice)), open(f'{out}/index.json', 'w'))
    print(len(unicas), 'falas;', sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(out) for f in fs) // 1024, 'KB')

main()
