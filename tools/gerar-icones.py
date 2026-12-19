#!/usr/bin/env python3
"""Gera os PNGs do ícone a partir do mesmo desenho do icon.svg.

Uso: python3 tools/gerar-icones.py   (requer Pillow)
"""
from pathlib import Path

from PIL import Image, ImageDraw

DESTINO = Path(__file__).resolve().parent.parent / "icons"

TEAL = (23, 126, 122)
ROSA = (246, 195, 207)
AZUL = (185, 214, 242)
ROXO = (216, 198, 240)
VERDE = (211, 233, 200)
BRANCO = (255, 255, 255)


def desenhar(tamanho, margem_segura=False):
    escala = tamanho / 512
    img = Image.new("RGBA", (tamanho, tamanho), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    def caixa(x, y, w, h, raio, cor):
        d.rounded_rectangle(
            [x * escala, y * escala, (x + w) * escala, (y + h) * escala],
            radius=raio * escala, fill=cor)

    if margem_segura:
        # Maskable: fundo cheio, desenho dentro da zona segura.
        d.rectangle([0, 0, tamanho, tamanho], fill=TEAL)
        desloc = 56
        caixa(96 + desloc * 0, 120, 320, 300, 28, BRANCO)
    else:
        caixa(0, 0, 512, 512, 96, TEAL)
        caixa(96, 120, 320, 300, 28, BRANCO)
    caixa(96, 120, 320, 72, 28, ROSA)
    d.rectangle([96 * escala, 164 * escala, 416 * escala, 192 * escala], fill=ROSA)
    for cx in (168, 344):
        r = 18 * escala
        d.ellipse([cx * escala - r, 104 * escala - r, cx * escala + r, 104 * escala + r],
                  fill=BRANCO)
    celulas = [(128, 224, ROSA), (220, 224, AZUL), (312, 224, VERDE),
               (128, 308, VERDE), (220, 308, ROXO), (312, 308, ROSA)]
    for x, y, cor in celulas:
        caixa(x, y, 72, 64, 12, cor)
    return img


def main():
    desenhar(192).save(DESTINO / "icon-192.png")
    desenhar(512).save(DESTINO / "icon-512.png")
    desenhar(512, margem_segura=True).save(DESTINO / "icon-maskable-512.png")
    desenhar(180).save(DESTINO / "apple-touch-icon.png")
    print("ícones gerados em", DESTINO)


if __name__ == "__main__":
    main()
