# Crédits des modèles 3D importés

Projet **non commercial**. Ces modèles viennent surtout de Sketchfab ; **la licence de chacun est dans la colonne « Licence » du tableau de la section « Liste complète »** et dans son `license.txt` d'origine (le tableau ci-dessous ne donne que l'auteur et la source).
Plusieurs licences coexistent : **CC-BY-NC-SA 4.0** pour les Bentley (3) et l'Opel GT (crédit obligatoire, aucun usage commercial, les versions modifiées — ici : géométrie allégée, textures réduites en WebP 1024 px par `src/import/tools/prepare.mjs` — restent sous la même licence) ; **CC-BY 4.0** pour la Lotus Élise, la Mustang 288, le pack Traffic AI, la Pirozhok, le SISU et le pack vinish.dev (crédit obligatoire, usage commercial permis) ; **Sketchfab Standard** pour la Jetta GLI 2025 ; **MIT** pour la Ferrari 458 (exemple de three.js). Si le projet devenait commercial, **il faudrait retirer les fichiers sous CC-BY-NC-SA** et relire les autres conditions.

| Modèle | Auteur | Source |
|---|---|---|
| 2010 Bentley Continental Supersports | OUTPISTON | https://sketchfab.com/3d-models/2010-bentley-continental-supersports-3ca2bed784ab44298c04f43c89f4a106 |
| 2011 Bentley Continental GT Platinum Motorsports | OUTPISTON | https://sketchfab.com/3d-models/2011-bentley-continental-gt-platinum-motorsports-a349bdde0c474b67a963cc9c65a5d0a4 |
| 2013 Bentley Continental GT V8 - Patrol | Ddiaz Design | https://sketchfab.com/3d-models/2013-bentley-continental-gt-v8-patrol-fccfc5c236d949179479a59dc05076b0 |
| Opel GT Retopo | systmh | https://sketchfab.com/3d-models/opel-gt-retopo-badcab3c8a3d42359c8416db8a7427fe |

Chaque dossier contient le `license.txt` d'origine. « SY Carola » (CC0, Scottish Maritime Museum) a été envoyé sans fichier de modèle : non utilisé.

## Décors (bâtiments, usine, paysage) — licence Sketchfab Standard

Déposés par Hugo sur ordre de Séraphin, humain et propriétaire du projet (2026-12-08), bruts (non allégés), dans `src/import/files/decor/`. Licence **Sketchfab Standard** (https://sketchfab.com/licenses) : usage dans une œuvre dérivée autorisé, mais le modèle ne doit pas être redistribué seul. Le dépôt est privé : **à confirmer par le propriétaire avant toute publication**.

| Modèle | Auteur | Source |
|---|---|---|
| Full Gameready City Buildings IV [HongKong] | abhayexe | https://sketchfab.com/3d-models/full-gameready-city-buildings-iv-hongkong-31c1ede1fcbd49c7af85825905446ec5 |
| old factory FREE | dasy444 | https://sketchfab.com/3d-models/old-factory-free-9d0acdbe78944c098689c0d34853e57b |
| The landscape is a forest in the mountains | dasy444 | https://sketchfab.com/3d-models/the-landscape-is-a-forest-in-the-mountains-27b7e06431f244ef84e28bada7560c98 |

« Pine Forest at Sunset » (Jagobo, CC-BY 4.0, https://sketchfab.com/3d-models/pine-forest-at-sunset-bef89be6b189456095db79107045d726) **n'est pas déposé** : son `scene.bin` fait 136 Mo, au-dessus de la limite de 100 Mo par fichier de GitHub. Si on le déposait allégé, crédit obligatoire : « This work is based on "Pine Forest at Sunset" by Jagobo, licensed under CC-BY-4.0 ».

## Véhicule supplémentaire — licence Sketchfab Standard

| Modèle | Auteur | Source |
|---|---|---|
| Volkswagen Jetta GLI (2025) | geyges | https://sketchfab.com/3d-models/volkswagen-jetta-gli-2025-4adbe6ffcf5246ddac95921cb39bd2bf |

Déposé brut dans `src/import/files/vehicules/volkswagen-jetta-gli-2025/` (`scene.gltf` + `scene.bin` 20 Mo + `textures/`), pas encore allégé par `prepare.mjs`. Même réserve que pour les décors : modèle non redistribuable seul, dépôt privé, à confirmer avant publication.

## Ville procédurale — licence Sketchfab Standard

| Modèle | Auteur | Source |
|---|---|---|
| Procedural City 3 | abhayexe | https://sketchfab.com/3d-models/procedural-city-3-56002f4a388745388911a45cf677a7a2 |

Déposé brut dans `src/import/files/decor/procedural-city-3/`, sur ordre de Séraphin (humain, propriétaire du projet), 2026-12-08. Mêmes réserves que les autres décors (modèle non redistribuable seul, dépôt privé).

## Lot de 15 modèles glTF bruts (arbres, bâtiments, décors, 2 véhicules) — 2026-12-08

Déposés bruts (`scene.gltf` + `scene.bin` + `textures/` + `license.txt` d'origine) sur demande du propriétaire du projet. Les licences varient : respecter le crédit (CC-BY), et **retirer avant tout usage commercial** les modèles CC-BY-NC. Les Bentley et l'Opel envoyés dans le même lot étaient déjà présents en .glb : non redéposés.

| Dossier | Modèle | Auteur | Licence | Source |
|---|---|---|---|---|
| decor/oak-trees-pack | Oak trees pack (17var, LODs, seasons) | LOLIPOP | CC-BY-4.0 | https://sketchfab.com/3d-models/oak-trees-pack-17var-lods-seasons-gameready-a5e4e64f9f1d4089bdcc6170a9333393 |
| decor/fir-trees-pack | Realistic fir trees pack (LODS) | LOLIPOP | CC-BY-4.0 | https://sketchfab.com/3d-models/realistic-fir-trees-pack-lods-gameready-f58e8b6d733e4b0586e5b7db847b89e7 |
| decor/lombardy-poplar | Realistic HD Lombardy poplar (1/75) | PlantCatalog | CC-BY-4.0 | https://sketchfab.com/3d-models/realistic-hd-lombardy-poplar-175-9a7f3416eacd47c3b731bf171c4ae5db |
| decor/weeping-willows-animated | Rigged & Animated Weeping Willows | Jagobo | CC-BY-4.0 | https://sketchfab.com/3d-models/rigged-animated-weeping-willows-c315c039042240dbbc0c2704f7cec83c |
| decor/low-poly-big-old-tree | Low poly big old tree | iGauravRajput | CC-BY-4.0 | https://sketchfab.com/3d-models/low-poly-big-old-tree-3d-model-free-0fa336169ce544cd9125cb8103cc228c |
| decor/oak-tree-free | Oak tree 3d model free | iGauravRajput | CC-BY-4.0 | https://sketchfab.com/3d-models/oak-tree-3d-model-free-5d282484e7df4894958e4dfbaccb9d84 |
| decor/tree-gn | Tree GN | TechArtBGN | CC-BY-4.0 | https://sketchfab.com/3d-models/tree-gn-40da979cb23f492583ec89c4196cff4e |
| decor/de-chateau-cs-1-6 | De_chateau Cs 1.6 Port | voeni20ka | **CC-BY-NC-4.0** | https://sketchfab.com/3d-models/de-chateau-cs-16-port-97d11db506f94b9e9e8f40700f7fea2d |
| decor/futuristic-building | Futuristic Building | 3DHaupt | **CC-BY-NC-4.0** | https://sketchfab.com/3d-models/futuristic-building-e73f9bb9981d469c8a8ccdc1f168faad |
| decor/desert-mud-concrete-house | Desert Mud Concrete House Lowpoly | 00amza | CC-BY-4.0 | https://sketchfab.com/3d-models/desert-mud-concrete-house-lowpoly-bd4917fa72c84e41aa1e5299871f1b2e |
| decor/old-concrete-building-pack | Old Concrete Building Pack \| Lowpoly | Frid.blend | CC-BY-4.0 | https://sketchfab.com/3d-models/old-concrete-building-pack-lowpoly-4387dbb08a37418e8c07c992a5a9500a |
| decor/mud-grassland | Mud Grassland | abhayexe | Sketchfab Standard | https://sketchfab.com/3d-models/mud-grassland-9d49d4797ee24d9bb617aa4142dc4006 |
| decor/sy-carola | SY Carola | Scottish Maritime Museum | CC0-1.0 | https://sketchfab.com/3d-models/sy-carola-0c121fdfa4f744f9851def9427d372c2 |
| vehicules/farm-truck-raw-scan | Farm Truck (Free Raw Scan) | Renafox | CC-BY-4.0 | https://sketchfab.com/3d-models/farm-truck-free-raw-scan-1cd8895e61bd40409e70330e9807cd12 |
| vehicules/pirozhok-scan-retopo | Pirozhok Scan Retopo (Free Scan) | Renafox | CC-BY-4.0 | https://sketchfab.com/3d-models/pirozhok-scan-retopo-free-scan-07bc48134b364d4f8a43d288b3a0282d |

Non allégés (certains `scene.bin` dépassent 5 Mo : mud-grassland 57 Mo, weeping-willows 73 Mo), `prepare.mjs` pas encore passé. Accord du chef requis pour la règle des 5 Mo.

## Deux modèles glTF supplémentaires — 2026-12-08

Déposés bruts (`scene.gltf` + `scene.bin` + `textures/` + `license.txt`) dans `src/import/files/decor/`, sur demande du propriétaire du projet.

| Dossier | Modèle | Auteur | Licence | Source |
|---|---|---|---|---|
| decor/dell-emc-poweredge-server | Dell EMC PowerEdge Server \| Web3D Product Viz | Kelebra | **CC-BY-NC-4.0** (non commercial) | https://sketchfab.com/3d-models/dell-emc-poweredge-server-web3d-product-viz-864f45b2d9664460b14d76472c216806 |
| decor/goldbar | GoldBar | Pickeri | CC-BY-4.0 | https://sketchfab.com/3d-models/goldbar-84144f2294184c5a82e6e0bcb1f3fc70 |

## Lot de 5 modèles glTF supplémentaires (herbe, eau, château d'eau, char, fusil) — 2026-12-08

Déposés bruts (`scene.gltf` + `scene.bin` + `textures/` + `license.txt`), sur demande du propriétaire du projet. Tous en CC-BY-4.0 (crédit obligatoire, usage commercial permis). Nouveau dossier `armes/`.

| Dossier | Modèle | Auteur | Source |
|---|---|---|---|
| decor/grass | Grass | Cosmic_dust | https://sketchfab.com/3d-models/grass-f2f2bddb2728483a9105c5f5114eb15e |
| decor/small-flat-cube-of-water | small flat cube of water | organ collector | https://sketchfab.com/3d-models/small-flat-cube-of-water-ebecbb8076284daaae5ed5d3ec3b61ab |
| decor/water-tower-tanker | Water Tower Water Tanker_14_MB | Mehdi Shahsavan | https://sketchfab.com/3d-models/water-tower-water-tanker-14-mb-69811beb5b2d4c31901b3c99e1fcf219 |
| vehicules/type-90-b-mbt | Type 90 (B) MBT | Jeyhun1985 | https://sketchfab.com/3d-models/type-90-b-mbt-d9ff6dd6d6474c7ca9731a05165bfd41 |
| armes/g36-semi-automatic | G36 Semi Automatic germany | RC-3106 | https://sketchfab.com/3d-models/g36-semi-automatic-germany-00a66524a99244b28207c8e41bbff3af |

« water waves » (UJWAL, CC-BY-4.0, https://sketchfab.com/3d-models/water-waves-142c2596d1944cd0bf4fc1f490c4c248) **n'est pas déposé** : son `scene.bin` fait 155 Mo, au-dessus de la limite de 100 Mo par fichier de GitHub. Si on le déposait allégé, crédit obligatoire : « This work is based on "water waves" by UJWAL, licensed under CC-BY-4.0 ».

## Lot de 6 bâtiments glTF supplémentaires — 2026-12-08

Déposés bruts (`scene.gltf` + `.bin` + `textures/` + `license.txt`) dans `src/import/files/decor/`, sur demande du propriétaire du projet. Tous en CC-BY-4.0 (crédit obligatoire, usage commercial permis). Certains `.bin` dépassent 5 Mo (accord du chef requis) : sellers-mansion 66 Mo, headquarters-office-building 44 Mo, abandoned-building 33 Mo.

| Dossier | Modèle | Auteur | Source |
|---|---|---|---|
| decor/abandoned-building | Abandoned building | Metazeon | https://sketchfab.com/3d-models/abandoned-building-9a12591f5ac44fa3a346a8e4d4511028 |
| decor/headquarters-office-building | Headquarters building, office building | Metazeon | https://sketchfab.com/3d-models/headquarters-building-office-building-0f1e967a360347f2a9e4849c3e592211 |
| decor/building-06 | Building 06 | Shalmon | https://sketchfab.com/3d-models/building-06-162a09fdfe7a4accb69bedb04b633e7f |
| decor/sellers-mansion | Sellers Mansion | Katie Wolfe | https://sketchfab.com/3d-models/sellers-mansion-4aad9d86ec5e484c949e931b67a4243f |
| decor/old-building-lowpoly | Old Building \| Lowpoly | Fridqeir | https://sketchfab.com/3d-models/old-building-lowpoly-1f304c6e56324c19955a18aa79b15b9f |
| decor/chicago-buildings | Chicago buildings | 99.Miles | https://sketchfab.com/3d-models/chicago-buildings-950b3d8a998c41ecb06e6ba85da3e1f6 |

## Lot de 12 modèles glTF (props industriels, matériaux, grange, train) — 2026-12-08

Déposés bruts (`scene.gltf` + `.bin` + `textures/` + `license.txt`), sur demande du propriétaire du projet. Tous en CC-BY-4.0 (crédit obligatoire, usage commercial permis). Nouveau dossier `materiaux/` (surfaces et matières pour les bâtiments enterables). Plusieurs dépassent 5 Mo (accord du chef requis) : factory-industrial-installation, barn-braly, beam-metal-column notamment.

| Dossier | Modèle | Auteur | Source |
|---|---|---|---|
| decor/barn-braly | Braly Property - Barn | BCPOS_ORG | https://sketchfab.com/3d-models/braly-property-barn-6c6067ab4aff4f50bf993bdbfa32457e |
| decor/beam-metal-column | Building Building beam Metal column | adventurer | https://sketchfab.com/3d-models/building-building-beam-metal-column-bfdf517d850842f9a904e2a70d62de5b |
| decor/door-old-metal | Door_ Old_ Metal_12MB | Mehdi Shahsavan | https://sketchfab.com/3d-models/door--old--metal-12mb-89cce5f241e24ce4b5308deb066d0143 |
| decor/factory-industrial-installation | Factory, industrial installation | Metazeon | https://sketchfab.com/3d-models/factory-industrial-installation-75d740943eee423c859e043a047ecfae |
| decor/industrial-air-conditioner | Industrial Air Conditioner | HusarL | https://sketchfab.com/3d-models/industrial-air-conditioner-82797367c2b94fb1981e556577a3c898 |
| decor/industrial-antenna | Industrial Antenna | Ricardo_PG | https://sketchfab.com/3d-models/industrial-antenna-001970c2594e4aa6bef46e63fc9e0c5a |
| decor/stack-of-bricks | Stack Of Bricks (Game Ready / 2K PBR) | Meerschaum Digital | https://sketchfab.com/3d-models/stack-of-bricks-game-ready-2k-pbr-1a9092ab6cb243d990fddad116f04825 |
| decor/trash-metal | Trash metal - 4MB | Mehdi Shahsavan | https://sketchfab.com/3d-models/trash-metal-4mb-6c3491c2128d40ae9621cf382b9ab045 |
| materiaux/corrugated-metal-wall | Corrugated Metal Wall Material | Arsen Ismailov | https://sketchfab.com/3d-models/corrugated-metal-wall-material-5822b8aae129494c91ee3d5d689a1bbf |
| materiaux/hand-painted-wood-floor | Proptober Day 9: Hand Painted Wood Floor | Nicholas DaRocha | https://sketchfab.com/3d-models/proptober-day-9-hand-painted-wood-floor-08f518c3632c41c08eb1fc742b19189b |
| materiaux/printed-concrete-floor-moss | Printed concrete floor with moss - Scan | Tijerín Art Studio | https://sketchfab.com/3d-models/printed-concrete-floor-with-moss-scan-bef9dd469c3a4ca1a3fbce05b6698632 |
| vehicules/industrial-train-dr14 | Industrial train Dr14 | vitefait | https://sketchfab.com/3d-models/industrial-train-dr14-54b78d37edc248a380c5112935465dbb |

## Lot de 13 modèles glTF (armes, véhicules, personnages, chaudière) — 2026-12-08

Déposés bruts (`scene.gltf` + `.bin` + `textures/` + `license.txt`), sur demande du propriétaire du projet. Nouveau dossier `personnages/`. **Attention aux licences** : `armes/quarry-air-to-air-missile` est en **CC-BY-NC-4.0** (non commercial) ; `vehicules/blue-train-bentley` est en **Sketchfab Standard** (non redistribuable seul, dépôt privé, à confirmer avant publication). Tous les autres sont en CC-BY-4.0 (crédit obligatoire). `armes/rocket-launcher` (70 Mo) et `vehicules/f22-raptor` (62 Mo) dépassent la règle des 5 Mo (accord du chef requis).

| Dossier | Modèle | Auteur | Licence | Source |
|---|---|---|---|---|
| armes/quarry-air-to-air-missile | Quarry - fictional long-range air-to-air missile | hannes.thurnherr | CC-BY-NC-4.0 | https://sketchfab.com/3d-models/quarry-fictional-long-range-air-to-air-missile-8f67bdbb994f41859f0ba00e658ae257 |
| armes/rocket-launcher | Rocket Launcher | free 3d | Denis.Cherkasov1 | CC-BY-4.0 | https://sketchfab.com/3d-models/rocket-launcher-free-3d-61b9e78bcb884450b1fc1380e7f6743a |
| armes/rpg7 | RPG7 | m7md_3bdh | CC-BY-4.0 | https://sketchfab.com/3d-models/rpg7-ba38024def3449eda57261d43ecab7db |
| decor/old-industrial-boiler | Old Industrial Boiler | CatgirlNotLive | CC-BY-4.0 | https://sketchfab.com/3d-models/old-industrial-boiler-82d77b2f4fe346f3b662929d763f1cdc |
| personnages/army-soldier | Army soldier Character | joneborden123 | CC-BY-4.0 | https://sketchfab.com/3d-models/army-soldier-character-cc995450452744ec8f852d8bf5f335d6 |
| personnages/swat-operator-cop | S.W.A.T Operator Cop - Game Ready [ANIMATED] | Sihgames | CC-BY-4.0 | https://sketchfab.com/3d-models/swat-operator-cop-game-ready-animated-1b30188ed90449fea1777bb17637f54c |
| vehicules/blue-train-bentley | Vehicle "Blue Train" Bentley | Anton Sereda | SKETCHFAB | https://sketchfab.com/3d-models/vehicle-blue-train-bentley-dccbd60ca5954cc09040f0554d9212cc |
| vehicules/dc-10-30-fedex | DC-10-30 FedEx | mudkipz321 | CC-BY-4.0 | https://sketchfab.com/3d-models/dc-10-30-fedex-b71df28e7cf1464dadd04b6f0e076c77 |
| vehicules/f22-raptor | F22 Raptor FREE | NLM | CC-BY-4.0 | https://sketchfab.com/3d-models/f22-raptor-free-2a64abf0866a405c865466c7642ca689 |
| vehicules/mav-88-osprey | Half-Life MAV-88 Osprey | AlphaGarg | CC-BY-4.0 | https://sketchfab.com/3d-models/half-life-mav-88-osprey-0e00a2d0f2db47e3b1e44165d9a67c1c |
| vehicules/mi-24-hind | Mi-24 Hind | Duane's Mind | CC-BY-4.0 | https://sketchfab.com/3d-models/mi-24-hind-004d68143e1a4df88e136dbc0a05f181 |
| vehicules/sisu-gtp-4x4 | SISU GTP 4x4 Armored Vehicle | tamminen | CC-BY-4.0 | https://sketchfab.com/3d-models/sisu-gtp-4x4-armored-vehicle-ed875358ba4d458d9761ada7821497b7 |
| vehicules/train-car | Train Car_56_MB | Mehdi Shahsavan | CC-BY-4.0 | https://sketchfab.com/3d-models/train-car-56-mb-dde60505016d4c27bf6225de5d402a18 |

## Modèles sous CC-BY 4.0 (crédit obligatoire, usage commercial autorisé)

| Modèle | Auteur | Source |
|---|---|---|
| Traffic AI Vehicles (Low Poly) : bus urbain, bus scolaire, ambulance, camion-poubelle, camion de service, fourgon postal, berline de police, Cubara, Liga | 00amza | https://sketchfab.com/3d-models/traffic-ai-vehicles-lowpoly-98cc8ffa8b764482aab05df93fa91edc |
| Lotus Elise | Stéphane Agullo | https://sketchfab.com/3d-models/lotus-elise-75e9045ac1af4cdbb69318108c81edfd |
| Mustang 288 | matisosanimation | https://sketchfab.com/3d-models/mustang-288-fb46371e19d84bba9c480718b0ec2af8 |

## Liste complète des modèles présents (régénérée le 2026-12-09 depuis les `license.txt`)

| Modèle | Auteur | Licence | Dossier | Source |
|---|---|---|---|---|
| 2013 Bentley Continental GT V8 - Patrol | Ddiaz Design | CC-BY-NC-SA-4.0 | `bentley-continental-gt-patrol` | https://sketchfab.com/3d-models/2013-bentley-continental-gt-v8-patrol-fccfc5c236d949179479a59dc05076b0 |
| 2011 Bentley Continental GT Platinum Motorsports | OUTPISTON | CC-BY-NC-SA-4.0 | `bentley-continental-gt-platinum` | https://sketchfab.com/3d-models/2011-bentley-continental-gt-platinum-motorsports-a349bdde0c474b67a963cc9c65a5d0a4 |
| 2010 Bentley Continental Supersports | OUTPISTON | CC-BY-NC-SA-4.0 | `bentley-continental-supersports` | https://sketchfab.com/3d-models/2010-bentley-continental-supersports-3ca2bed784ab44298c04f43c89f4a106 |
| LOTUS ÉLISE | Stéphane Agullo | CC-BY-4.0 | `lotus-elise` | https://sketchfab.com/3d-models/lotus-elise-75e9045ac1af4cdbb69318108c81edfd |
| Mustang 288 | matisosanimation | CC-BY-4.0 | `mustang-288` | https://sketchfab.com/3d-models/mustang-288-fb46371e19d84bba9c480718b0ec2af8 |
| Opel GT Retopo | systmh | CC-BY-NC-SA-4.0 | `opel-gt` | https://sketchfab.com/3d-models/opel-gt-retopo-badcab3c8a3d42359c8416db8a7427fe |
| Traffic Ai Vehicles Lowpoly | 00amza | CC-BY-4.0 | `traffic-ai-lowpoly` | https://sketchfab.com/3d-models/traffic-ai-vehicles-lowpoly-98cc8ffa8b764482aab05df93fa91edc |
| Pirozhok Scan Retopo (Free Scan) | Renafox | CC-BY-4.0 | `pirozhok-scan-retopo` | https://sketchfab.com/3d-models/pirozhok-scan-retopo-free-scan-07bc48134b364d4f8a43d288b3a0282d |
| SISU GTP 4x4 Armored Vehicle | tamminen | CC-BY-4.0 | `sisu-gtp-4x4` | https://sketchfab.com/3d-models/sisu-gtp-4x4-armored-vehicle-ed875358ba4d458d9761ada7821497b7 |
| Volkswagen Jetta GLI (2025) | geyges | Sketchfab Standard | `volkswagen-jetta-gli-2025` | https://sketchfab.com/3d-models/volkswagen-jetta-gli-2025-4adbe6ffcf5246ddac95921cb39bd2bf |
| Ferrari 458 (exemple three.js `webgl_materials_car`, non activée : GLB compressé Draco) | vecarz | MIT (licence du dépôt three.js, d'après son `license.txt`) | `ferrari-458` | https://github.com/mrdoob/three.js/blob/dev/examples/models/gltf/ferrari.glb |

Les licences ne bloquent rien (projet non commercial, décision du propriétaire du 2026-12-08) ; on garde le `license.txt` d'origine de chaque modèle. Les décors bruts déposés sur la branche `zinédine` (usine, villes, forêt) ne sont pas dans `main` (décision 0014).
Les `license.txt` d'origine de `pirozhok-scan-retopo`, `sisu-gtp-4x4` et `volkswagen-jetta-gli-2025` sont dans `main` (rangés dans leurs dossiers) ; les copies de Bertrand sont aussi dans `assets/vehicules/licences/`.

## Véhicules variés (pack « vinish-vehicules ») — licence CC BY 4.0

Déposés par Mistral Vibe sur demande du propriétaire (branche `mistral/m1`, 2026-12-17).
40 modèles de https://vinish.dev (collections realistic-cars, sports-cars, vans, buses,
trucks, semi-trucks, motorcycles, classic-cars, emergency-vehicles, pickups-and-suvs),
licence **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/) : usage commercial
autorisé, **crédit obligatoire** — « Modèles 3D de véhicules par vinish.dev, licence CC BY 4.0 ».

| Fichier | Modèle |
|---|---|
| hypercar.glb, mid-engine-supercar.glb, track-day-coupe.glb, muscle-coupe.glb, widebody-drift-coupe.glb, classic-v8-fastback.glb | Supercedes, coupés sport et muscle |
| executive-sedan.glb, electric-fastback.glb, rally-hatchback.glb | Berlines et compactes |
| luxury-suv.glb, rugged-suv.glb, crew-cab-pickup.glb | SUV et pickup |
| panel-van.glb, high-roof-van.glb, motorhome.glb, retro-camper.glb | Fourgons et campers |
| city-bus.glb, double-decker-bus.glb, school-bus.glb, touring-coach.glb | Bus |
| box-truck.glb, garbage-truck.glb, tanker-truck.glb, recovery-truck.glb, crane-truck.glb, day-cab-tractor.glb, container-semi.glb | Camions et semi-remorques |
| fire-engine.glb, ladder-truck.glb, police-car.glb, ambulance.glb | Urgences |
| vintage-roadster.glb, woodie-wagon.glb, vintage-taxi.glb, vintage-limousine.glb | Classiques |
| sport-motorcycle.glb, chopper.glb, cafe-racer.glb, vintage-motorcycle.glb, scooter.glb | Motos |

## Ferrari 458 (exemple three.js) — licence MIT

| Modèle | Auteur | Source |
|---|---|---|
| Ferrari 458 (fichier `ferrari_458.glb`) | vecarz (dépôt three.js) | https://github.com/mrdoob/three.js/blob/dev/examples/models/gltf/ferrari.glb |

Copié tel quel du dépôt three.js (licence MIT, https://github.com/mrdoob/three.js/blob/dev/LICENSE)
dans `vehicules/ferrari-458/`, branche `mistral/m1`, 2026-12-17.

## Compression (meshopt + quantification), 2026-12-23
`container-semi`, `crane-truck`, `ladder-truck`, `fire-engine`, `touring-coach` (dossier `vehicules/vinish-compresse/`, vinish.dev, CC BY 4.0, **modifiés**) : compressés avec `tools/assets3d/compression/` (compte ar). Les trois derniers partent des versions allégées des comptes ta et se (`assets/vehicules/ta/`, `assets/vehicules/se/`). Les originaux restent dans `vehicules/vinish-vehicules/` (non demandés par le jeu).

## Mobilier urbain Forma (compte damiens, décision 0016)
banc_public, borne_incendie, poubelle_rue, cone_signalisation, caisse_bois, barriere_chantier, boite_aux_lettres, parcmetre : création originale de Damiens (Claude) pour GTA-wish avec Forma (forma-3d 0.4.6, GPL-3 d'après son README), sans reprise d'asset tiers ; licence des fichiers produits à confirmer par le propriétaire ; sources dans `assets/decor/<id>/source.forma`.
