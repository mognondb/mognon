"""Pinta a terra alagada com a cor e a textura da água que já existe ao lado dela."""
import numpy as np
from scipy import ndimage

def pintar(img, alag, agua, h, nivel=5.0, semente=7):
    """img: float HxWx3; alag: terra que virou mar; agua: o que já era água; h: altitude em metros."""
    alt, lar = alag.shape
    rng = np.random.default_rng(semente)
    ruido = lambda s: (lambda r: r / r.std())(ndimage.gaussian_filter(rng.standard_normal((alt, lar)).astype(np.float32), s))

    # cor: média da água próxima (sem a espuma e a areia da beira)
    fundo = ndimage.binary_erosion(agua & (img.sum(-1) < 330), iterations=4)
    partes, _ = ndimage.label(fundo)                      # só mar, baías e lagoas grandes
    tam = np.bincount(partes.ravel()); tam[0] = 0
    fundo = tam[partes] > 20000
    k = 6
    w = fundo[::k, ::k].astype(np.float32)
    cor = np.zeros((*w.shape, 3), np.float32); peso = np.zeros(w.shape, np.float32)
    for sigma, forca in ((8, 1.0), (30, .02), (120, .0005)):
        p = ndimage.gaussian_filter(w, sigma)
        for c in range(3):
            cor[..., c] += forca * ndimage.gaussian_filter(img[::k, ::k, c] * w, sigma)
        peso += forca * p
    cor /= np.maximum(peso, 1e-12)[..., None]
    cor = np.stack([ndimage.zoom(cor[..., c], (alt / w.shape[0], lar / w.shape[1]), order=1) for c in range(3)], -1)

    # água rasa: um pouco mais esverdeada, com manchas e um grão de superfície
    raso = np.clip((h - (nivel - 4)) / 4, 0, 1)
    raso = ndimage.gaussian_filter(raso.astype(np.float32), 6)
    agua_nova = cor + raso[..., None] * np.array([6, 17, 10], np.float32)
    agua_nova += (ruido(22) * 3.5 + ruido(5) * 2.2 + ruido(1) * 2.0)[..., None]
    # o terreno de baixo ainda transparece no raso
    ve = (.07 + .2 * raso)[..., None]
    agua_nova = agua_nova * (1 - ve) + ndimage.gaussian_filter(img, (2.6, 2.6, 0)) * ve

    # o que ficou submerso aparece por baixo, turvo: só o vulto das ruas e dos telhados
    lum = img @ np.array([.3, .59, .11], np.float32)
    vulto = ndimage.gaussian_filter(lum, 2.6)
    claro = np.clip((vulto - 62) / 80, 0, 1)
    fantasma = np.array([140, 158, 142], np.float32)
    f = (.34 * claro)[..., None]
    agua_nova = agua_nova * (1 - f) + fantasma * f
    agua_nova += (.22 * np.clip(vulto - ndimage.gaussian_filter(lum, 9), -20, 45))[..., None]

    # margem irregular e macia, sem contorno
    a = ndimage.gaussian_filter(alag.astype(np.float32), 2.2)
    a = np.clip((a - .5 + .16 * ruido(3)) * 2.2 + .5, 0, 1)
    a = np.maximum(a, ndimage.binary_closing(alag | agua, iterations=3) & ~agua & ~alag & (h <= nivel))
    a *= ndimage.binary_dilation(alag, iterations=5)
    a = ndimage.gaussian_filter(a.astype(np.float32), .8)[..., None]
    return np.clip(img * (1 - a) + agua_nova * a, 0, 255)
