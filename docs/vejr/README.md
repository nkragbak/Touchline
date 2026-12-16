# Regn, storm og sne i 3D

[Se seks sekunder fra samme vinkel i regn, storm og sne](vejr.mp4)

## Målinger i Chromium

Den nye version sender tid og kameraets placering til en shader, som flytter nedbøren. Hver dråbe eller hvert snefnug har samme startdata gennem hele kampen. Antallet af partikler er uændret.

| Vejr | Partikler | JavaScript før | JavaScript efter |
| --- | ---: | ---: | ---: |
| Regn | 4.200 | 0,31 ms | < 0,001 ms |
| Storm | 6.500 | 0,47 ms | < 0,001 ms |
| Sne | 4.000 | 0,41 ms | < 0,001 ms |

Tallene viser tiden pr. kald til `g3StepWeather` i en isoleret test. Vi målte ni serier med 500 kald efter en opvarmningsrunde og brugte medianen. Den nye funktion er tæt på målegrænsen. GPU-tid, samlet RAM-forbrug og billedhastighed er ikke målt.

I kampbillederne faldt antallet af tegnekald fra 542 til 541 i regn og fra 534 til 533 i sne. Nedbøren tegnes nu i én passage. Videoen indlæses ikke af spillet.
