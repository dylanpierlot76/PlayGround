// REAL LIFE RP — données du monde de Nova-Vie
export const WORLD = { w: 4000, h: 3000, tile: 512, tileScale: 1.25 };

export const ROADS = [
  { id:'h0', name:'Route de la Campagne', dir:'h', pos:260, from:0, to:4000, w:56, kind:'country' },
  { id:'h1', name:'Autoroute A1', dir:'h', pos:520, from:0, to:4000, w:96, kind:'highway' },
  { id:'h2', name:'Avenue Centrale', dir:'h', pos:1050, from:0, to:4000, w:88, kind:'avenue' },
  { id:'h3', name:'Rue des Lilas', dir:'h', pos:1750, from:0, to:4000, w:80, kind:'street' },
  { id:'h4', name:'Route du Parc', dir:'h', pos:2350, from:0, to:3600, w:80, kind:'street' },
  { id:'h5', name:'Chemin du Sud', dir:'h', pos:2850, from:0, to:3600, w:64, kind:'street' },
  { id:'v1', name:'Rue des Écoles', dir:'v', pos:400, from:0, to:2850, w:64, kind:'street' },
  { id:'v2', name:'Boulevard de la République', dir:'v', pos:900, from:0, to:3000, w:96, kind:'avenue' },
  { id:'v3', name:'Rue des Artisans', dir:'v', pos:1450, from:520, to:2850, w:64, kind:'street' },
  { id:'v4', name:'Avenue des Sciences', dir:'v', pos:2000, from:0, to:3000, w:96, kind:'avenue' },
  { id:'v5', name:'Rue de l’Industrie', dir:'v', pos:2550, from:520, to:2850, w:64, kind:'street' },
  { id:'v6', name:'Rue du Port', dir:'v', pos:3050, from:0, to:3000, w:88, kind:'avenue' },
  { id:'v7', name:'Promenade des Dunes', dir:'v', pos:3600, from:0, to:2350, w:64, kind:'street' },
];

export const DISTRICTS = [
  { id:'campagne', name:'Campagne du Val-Vert', test:(x,y)=>x<2000&&y<520, color:'#6f9e58' },
  { id:'village', name:'Village de Saint-Clair', test:(x,y)=>x>=2000&&y<520, color:'#b58b5a' },
  { id:'bellevue', name:'Bellevue', test:(x,y)=>x<900&&y>=520&&y<2350, color:'#7aa874' },
  { id:'centre', name:'Centre-ville', test:(x,y)=>x>=900&&x<2000&&y>=520&&y<1750, color:'#5b8fa8' },
  { id:'sciences', name:'Quartier des Sciences', test:(x,y)=>x>=2000&&x<3050&&y>=520&&y<1750, color:'#7a7fb5' },
  { id:'lilas', name:'Quartier des Lilas', test:(x,y)=>x>=900&&x<2000&&y>=1750&&y<2850, color:'#b58aa8' },
  { id:'industrie', name:'Zone Industrielle', test:(x,y)=>x>=2000&&x<3050&&y>=1750&&y<2850, color:'#8a8f98' },
  { id:'port', name:'Quartier du Port', test:(x,y)=>x>=3050&&x<3600&&y>=520&&y<2850, color:'#4f9aa3' },
  { id:'plage', name:'Plage des Embruns', test:(x,y)=>x>=3600&&y>=1750, color:'#e0c27a' },
  { id:'dunes', name:'Les Dunes', test:(x,y)=>x>=3600&&y>=520&&y<1750, color:'#c9a66b' },
  { id:'sud', name:'Périphérie Sud', test:(x,y)=>y>=2850, color:'#7d9b6a' },
];
export function districtAt(x,y){ return DISTRICTS.find(d=>d.test(x,y)) || DISTRICTS[0]; }

// B(id, nom, type, quartier, x, y, largeur, hauteur, entréeX, entréeY, côté, icône, description)
const B = (id,name,type,district,x,y,w,h,ex,ey,side,icon,desc) => ({ id,name,type,district,x,y,w,h,entrance:{x:ex,y:ey,side},icon,desc });
export const BUILDINGS = [
  // Campagne & village
  B('ferme_valvert','Ferme du Val-Vert','farm','campagne',470,320,200,110,570,450,'bottom','🚜','Une ferme familiale au cœur des champs.'),
  B('grange_valvert','Grange du Val-Vert','farm','campagne',700,320,120,110,760,450,'bottom','🌾','Stockage de céréales et de foin.'),
  B('cabane_peche','Cabane du Pêcheur','house','campagne',120,90,120,90,180,205,'bottom','🎣','Un refuge paisible au bord de l’étang.'),
  B('boulangerie_st_clair','Boulangerie Saint-Clair','bakery','village',2090,320,160,110,2170,450,'bottom','🥖','Le pain chaud du village depuis 1962.'),
  B('eglise_st_clair','Église Saint-Clair','church','village',2300,80,180,130,2390,225,'bottom','⛪','La petite église au clocher de pierre.'),
  B('mairie_st_clair','Mairie de Saint-Clair','mairie','village',2300,320,180,110,2390,450,'bottom','🏛️','Services municipaux du village.'),
  B('ferme_pres','Ferme des Prés','farm','village',2620,320,160,110,2700,450,'bottom','🐄','Produits fermiers et fromages du village.'),
  B('maison_st_clair','Maison Saint-Clair','house','village',2800,320,160,110,2880,450,'bottom','🏡','Une maison de village pleine de charme.'),
  B('auberge_village','Auberge du Village','hotel','village',3130,320,180,110,3220,450,'bottom','🛏️','Chambres d’hôtes et table du terroir.'),
  B('marche_village','Marché du Village','shop','village',3340,320,190,110,3435,450,'bottom','🧺','Produits locaux, fruits et légumes de saison.'),
  B('maison_campagne','Maison de Campagne','house','village',3670,320,150,110,3745,450,'bottom','🌻','Une maison au calme, entourée de champs.'),
  B('gite_st_clair','Gîte Saint-Clair','house','village',3840,320,140,110,3910,450,'bottom','🏡','Un gîte chaleureux pour les voyageurs.'),
  // Bellevue
  B('maison_tilleuls','Maison des Tilleuls','house','bellevue',30,620,140,150,100,790,'bottom','🏡','Maison familiale avec jardin.'),
  B('maison_parc','Maison du Parc','house','bellevue',190,620,140,150,260,790,'bottom','🏡','Une maison calme face au parc.'),
  B('maison_bellevue','Maison Bellevue','house','bellevue',30,820,140,130,100,965,'bottom','🏡','Maison de plain-pied avec véranda.'),
  B('maison_roses','Maison des Roses','house','bellevue',190,820,140,130,260,965,'bottom','🌹','Un jardin de roses réputé dans le quartier.'),
  B('ecole_bellevue','École Bellevue','school','bellevue',30,1140,280,200,170,1360,'bottom','🎒','École primaire et centre de formation.'),
  B('maison_chene','Maison du Chêne','house','bellevue',30,1400,140,140,100,1560,'bottom','🏡','Une maison ombragée par un vieux chêne.'),
  B('maison_oiseaux','Maison des Oiseaux','house','bellevue',190,1400,140,140,260,1560,'bottom','🏡','Petite maison avec volière.'),
  B('maison_champs','Maison des Champs','house','bellevue',30,2440,140,150,100,2610,'bottom','🏡','Aux portes de la campagne.'),
  B('maison_soleil','Maison du Soleil','house','bellevue',190,2440,140,150,260,2610,'bottom','🏡','Maison lumineuse exposée sud.'),
  B('maison_vignes','Maison des Vignes','house','bellevue',30,2630,140,140,100,2790,'bottom','🍇','Une maison avec treille de vigne.'),
  B('maison_moulin','Maison du Moulin','house','bellevue',190,2630,140,140,260,2790,'bottom','🏡','Ancienne maison de meunier.'),
  // C1
  B('supermarche','Supermarché Nova','supermarket','bellevue',470,610,340,300,640,945,'bottom','🛒','Courses, produits frais et essentiels du quotidien.'),
  B('gym','Salle de sport FitZone','gym','bellevue',470,1140,340,280,640,1445,'bottom','🏋️','Musculation, cardio et cours collectifs.'),
  B('pharmacie_bellevue','Pharmacie Bellevue','pharmacy','bellevue',470,1470,160,180,550,1672,'bottom','💊','Médicaments et conseils santé.'),
  B('salon_coiffure','Salon Coiffure & Style','shop','bellevue',650,1470,160,180,730,1672,'bottom','💇','Coupe, couleur et soins.'),
  B('res_lilas','Résidence Les Lilas','apartment','lilas',470,1840,340,220,640,2085,'bottom','🏢','Votre immeuble : studios et appartements.'),
  B('lycee_lilas','Lycée des Lilas','school','lilas',470,2430,340,330,640,2785,'bottom','🎓','Lycée général et centre de formation professionnelle.'),
  // C2
  B('mairie','Hôtel de Ville','mairie','centre',990,610,380,300,1180,940,'bottom','🏛️','Mariages, entreprises, impôts et services publics.'),
  B('hopital','Hôpital Saint-Luc','hospital','centre',990,1140,380,300,1390,1290,'right','🏥','Urgences, consultations et soins.'),
  B('pharmacie_centrale','Pharmacie Centrale','pharmacy','centre',990,1480,170,170,1075,1672,'bottom','💊','Grande pharmacie du centre-ville.'),
  B('cafe_lumiere','Café Lumière','cafe','centre',1190,1480,190,170,1285,1672,'bottom','☕','Café, brunch et pâtisseries maison.'),
  B('res_republique','Résidence République','apartment','lilas',990,1840,380,230,1180,2095,'bottom','🏢','Appartements confortables en plein centre.'),
  B('gare','Gare Routière','station','lilas',990,2430,380,300,1180,2785,'bottom','🚌','Bus régionaux et taxis pour toute la ville.'),
  // C3
  B('banque','Banque Nova','bank','centre',1520,610,380,300,1710,940,'bottom','🏦','Comptes, crédits, épargne et investissements.'),
  B('commissariat','Commissariat Central','police','centre',1520,1140,380,300,1915,1290,'right','🚓','Police, permis et sécurité publique.'),
  B('restaurant_gourmet','Restaurant Le Gourmet','restaurant','centre',1520,1480,180,170,1610,1672,'bottom','🍽️','Cuisine gastronomique et menu du jour.'),
  B('boutique_elegance','Boutique Élégance','shop','centre',1730,1480,180,170,1820,1672,'bottom','👗','Prêt-à-porter, accessoires et fleurs.'),
  B('tour_horizon','Tour Horizon','office','lilas',1520,1840,380,230,1710,2095,'bottom','🏢','Bureaux, cabinets et espaces de coworking.'),
  B('garage','Garage AutoPro','garage','lilas',1520,2430,380,300,1710,2785,'bottom','🔧','Réparation, entretien et vente de véhicules.'),
  // C4
  B('siege_novacorp','Siège NovaCorp','office','sciences',2090,610,380,300,2280,940,'bottom','🏢','Le géant des technologies de Nova-Vie.'),
  B('universite','Université de Nova-Vie','university','sciences',2090,1140,380,300,2280,1465,'bottom','🎓','Formations supérieures et recherche.'),
  B('usine_mecapro','Usine MécaPro','factory','industrie',2090,1840,380,230,2280,2095,'bottom','🏭','Pièces mécaniques et maintenance industrielle.'),
  B('entrepot_loginova','Entrepôt LogiNova','warehouse','industrie',2090,2430,380,300,2280,2785,'bottom','📦','Logistique et distribution régionale.'),
  // C5
  B('centre_commercial','Centre Commercial Nova','supermarket','sciences',2620,610,340,300,2790,940,'bottom','🛍️','Boutiques, galerie marchande et hypermarché.'),
  B('cinema','Cinéma Lumière','cinema','sciences',2620,1140,340,200,2790,1365,'bottom','🎬','Salles climatisées et avant-premières.'),
  B('pizzeria_bella','Pizzeria Bella','restaurant','sciences',2620,1400,160,250,2700,1672,'bottom','🍕','Pizzas au feu de bois et livraisons.'),
  B('bowling','Bowling Nova','leisure','sciences',2800,1400,160,250,2880,1672,'bottom','🎳','Pistes de bowling, billards et jeux.'),
  B('usine_agroval','Usine AgroVal','factory','industrie',2620,1840,340,230,2790,2095,'bottom','🏭','Agroalimentaire et conditionnement.'),
  B('depot_portuaire','Dépôt Portuaire','warehouse','industrie',2620,2430,340,300,2790,2785,'bottom','🚚','Dépôt logistique du port.'),
  // C6
  B('hotel_nova','Hôtel Nova','hotel','port',3130,610,400,300,3330,940,'bottom','🏨','Hôtel 4 étoiles, spa et restaurant.'),
  B('clinique','Clinique des Oliviers','clinic','port',3130,1140,190,250,3225,1415,'bottom','🩺','Clinique privée et spécialistes.'),
  B('agence_horizon','Agence Immobilière Horizon','agency','port',3340,1140,190,250,3435,1415,'bottom','🏠','Achat, location et gestion immobilière.'),
  B('brasserie_port','Brasserie du Port','restaurant','port',3130,1840,190,220,3225,2085,'bottom','🍺','Brasserie conviviale face au port.'),
  B('atelier_velo','Atelier Vélo & Co','shop','port',3340,1840,190,220,3435,2085,'bottom','🚲','Vélos, réparations et accessoires.'),
  B('res_marina','Résidence Marina','apartment','port',3130,2110,400,150,3330,2285,'bottom','🏢','Appartements avec vue sur la marina.'),
  B('marche_poissons','Marché aux Poissons','shop','port',3130,2440,190,200,3225,2665,'bottom','🐟','Poissons frais et fruits de mer.'),
  B('ecole_voile','École de Voile','school','port',3340,2440,190,200,3435,2665,'bottom','⛵','Cours de voile et sorties en mer.'),
  // C7
  B('villa_dunes','Villa des Dunes','house','dunes',3670,620,300,300,3820,945,'bottom','🏖️','Villa de standing à deux pas de la plage.'),
  B('hotel_dunes','Hôtel des Dunes','hotel','dunes',3670,1140,300,300,3820,1465,'bottom','🌅','Hôtel de charme face à l’océan.'),
];

export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map(b=>[b.id,b]));

export const OUTDOOR_SPOTS = [
  { id:'park_bellevue', name:'Parc Bellevue', x:170, y:2050, r:130, kind:'park' },
  { id:'park_sciences', name:'Parc des Sciences', x:2280, y:1585, r:70, kind:'park' },
  { id:'park_oliviers', name:'Parc des Oliviers', x:3330, y:1565, r:80, kind:'park' },
  { id:'plage', name:'Plage des Embruns', x:3760, y:2200, r:150, kind:'beach' },
  { id:'plage_promenade', name:'Promenade des Embruns', x:3730, y:1900, r:100, kind:'beach' },
  { id:'campagne', name:'Champs du Val-Vert', x:1100, y:120, r:170, kind:'country' },
  { id:'foret', name:'Bois des Cerfs', x:1600, y:120, r:130, kind:'country' },
  { id:'village_place', name:'Place du Village', x:2960, y:150, r:55, kind:'village' },
];

export const LEISURE_BUILDINGS = ['cinema','bowling','gym','centre_commercial','cafe_lumiere','brasserie_port','supermarche','boutique_elegance','salon_coiffure','atelier_velo','marche_poissons','marche_village','auberge_village'];
export const FOOD_BUILDINGS = ['cafe_lumiere','restaurant_gourmet','pizzeria_bella','brasserie_port','boulangerie_st_clair','auberge_village'];
export const SCHOOL_BUILDINGS = ['ecole_bellevue','lycee_lilas','universite','ecole_voile'];

// J(id, titre, employeur, catégorie, salaire/service, début, fin, type de mission, certification, compétence, icône, description)
const J = (id,title,employer,category,salary,start,end,missionType,cert,skill,icon,desc) => ({ id,title,employer,category,salary,start,end,missionType,cert,skill,icon,desc });
export const JOBS = [
  J('livreur','Livreur','pizzeria_bella','restauration',85,9,17,'delivery',null,'conduite','🛵','Livrez les commandes de la pizzeria dans toute la ville.'),
  J('serveur','Serveur','cafe_lumiere','restauration',75,8,16,'service',null,'charisme','🍽️','Prenez les commandes et servez les clients du café.'),
  J('barista','Barista','cafe_lumiere','restauration',80,7,15,'service',null,'cuisine','☕','Préparez cafés et boissons gourmandes.'),
  J('cuisinier','Cuisinier','restaurant_gourmet','restauration',110,10,18,'service','cuisine','cuisine','👨‍🍳','Réalisez les plats du menu du Gourmet.'),
  J('chef_rang','Chef de rang','restaurant_gourmet','restauration',130,10,18,'service','cuisine','charisme','🎩','Coordonnez le service en salle.'),
  J('pizzaolo','Pizzaïolo','pizzeria_bella','restauration',100,11,19,'service','cuisine','cuisine','🍕','Enfournez les pizzas au feu de bois.'),
  J('barman','Barman','brasserie_port','restauration',95,16,23,'service',null,'charisme','🍹','Préparez cocktails et boissons au comptoir.'),
  J('commis','Commis de cuisine','brasserie_port','restauration',70,10,18,'service',null,'cuisine','🔪','Aidez en cuisine et préparez les entrées.'),
  J('receptionniste','Réceptionniste','hotel_nova','restauration',90,7,15,'quiz',null,'charisme','🛎️','Accueillez les clients et gérez les réservations.'),
  J('valet_chambre','Valet de chambre','hotel_dunes','restauration',65,8,16,'service',null,'forme','🧹','Entretenez les chambres de l’hôtel des Dunes.'),
  J('caissier','Caissier','centre_commercial','commerce',70,8,16,'service',null,'charisme','🛒','Encaissez les achats et conseillez les clients.'),
  J('vendeur','Vendeur','boutique_elegance','commerce',80,9,17,'service',null,'charisme','👔','Conseillez et vendez les collections.'),
  J('gerant_magasin','Gérant de magasin','centre_commercial','commerce',150,9,18,'quiz','commerce','finance','📊','Pilotez les ventes et l’équipe du centre commercial.'),
  J('poissonnier','Poissonnier','marche_poissons','commerce',85,6,14,'service',null,'cuisine','🐟','Préparez et vendez les produits de la mer.'),
  J('boulanger','Boulanger','boulangerie_st_clair','commerce',95,5,13,'service','cuisine','cuisine','🥖','Pétrissez et enfournez les pains du village.'),
  J('patissier','Pâtissier','boulangerie_st_clair','commerce',105,6,14,'service','cuisine','cuisine','🧁','Créez tartes, éclairs et gâteaux.'),
  J('vendeur_marche','Vendeur de marché','marche_village','commerce',65,7,15,'service',null,'charisme','🧺','Vendez les produits fermiers du village.'),
  J('libraire','Libraire','centre_commercial','commerce',75,9,17,'quiz',null,'charisme','📚','Conseillez romans, BD et essais.'),
  J('fleuriste','Fleuriste','boutique_elegance','commerce',70,8,16,'service',null,'charisme','💐','Composez bouquets et compositions florales.'),
  J('teleconseiller','Téléconseiller','siege_novacorp','commerce',80,9,17,'quiz',null,'charisme','🎧','Répondez aux clients de NovaCorp.'),
  J('infirmier','Infirmier','hopital','sante',140,7,19,'quiz','sante','sante','💉','Prenez soin des patients de l’hôpital.'),
  J('medecin','Médecin généraliste','hopital','sante',240,8,18,'quiz','sante','sante','🩺','Diagnostiquez et soignez les patients.'),
  J('aide_soignant','Aide-soignant','clinique','sante',95,7,15,'service','secourisme','sante','🛏️','Accompagnez les patients de la clinique.'),
  J('pharmacien','Pharmacien','pharmacie_centrale','sante',160,9,18,'quiz','sante','sante','💊','Délivrez les ordonnances et conseillez.'),
  J('secouriste','Secouriste','hopital','sante',110,8,20,'patrol','secourisme','sante','🚑','Intervenez rapidement sur les urgences.'),
  J('kine','Kinésithérapeute','clinique','sante',130,8,17,'timing','sante','sante','🦴','Rééduquez et soulagez les patients.'),
  J('sage_femme','Sage-femme','hopital','sante',170,8,18,'quiz','sante','sante','👶','Accompagnez les futures mamans.'),
  J('psychologue','Psychologue','clinique','sante',150,9,18,'quiz','sante','charisme','🧠','Écoutez et accompagnez vos patients.'),
  J('opticien','Opticien','pharmacie_bellevue','sante',100,9,17,'timing',null,'sante','👓','Adaptez lunettes et lentilles.'),
  J('veterinaire','Vétérinaire','clinique','sante',145,9,18,'quiz','sante','sante','🐾','Soignez les animaux de compagnie.'),
  J('agent_police','Agent de police','commissariat','securite',130,7,19,'patrol','secourisme','forme','👮','Patrouillez et veillez à la sécurité des habitants.'),
  J('pompier','Pompier','commissariat','securite',125,7,19,'patrol','secourisme','forme','🚒','Intervenez sur les incendies et accidents.'),
  J('agent_securite','Agent de sécurité','centre_commercial','securite',85,8,20,'patrol',null,'forme','🛡️','Surveillez le centre commercial.'),
  J('gardien_prison','Gardien de prison','commissariat','securite',95,6,18,'quiz',null,'forme','🔐','Assurez la surveillance du commissariat.'),
  J('agent_entretien','Agent d’entretien','mairie','securite',65,6,14,'timing',null,'forme','🧽','Gardez la mairie propre et accueillante.'),
  J('eboueur','Éboueur','mairie','securite',70,5,13,'patrol',null,'forme','🗑️','Collectez les déchets de la ville.'),
  J('chauffeur_bus','Chauffeur de bus','gare','securite',100,6,18,'delivery','permis','conduite','🚌','Conduisez les bus de la gare routière.'),
  J('controleur','Contrôleur','gare','securite',80,8,16,'quiz',null,'charisme','🎫','Contrôlez les billets et renseignez les voyageurs.'),
  J('agent_accueil','Agent d’accueil','mairie','securite',75,8,16,'quiz',null,'charisme','ℹ️','Accueillez et orientez les administrés.'),
  J('inspecteur','Inspecteur','commissariat','securite',180,8,18,'quiz','secourisme','charisme','🕵️','Menez les enquêtes du commissariat.'),
  J('mecanicien','Mécanicien','garage','technique',115,8,17,'timing','mecanique','mecanique','🔧','Réparez et entretenez les véhicules.'),
  J('carrossier','Carrossier','garage','technique',105,8,17,'timing','mecanique','mecanique','🚗','Réparez la carrosserie et la peinture.'),
  J('electricien','Électricien','usine_mecapro','technique',120,7,16,'timing','btp','mecanique','⚡','Installez et réparez les réseaux électriques.'),
  J('soudeur','Soudeur','usine_mecapro','technique',110,7,16,'timing','btp','mecanique','🔥','Assemblez les pièces métalliques.'),
  J('ouvrier_usine','Ouvrier d’usine','usine_agroval','technique',85,6,14,'timing',null,'forme','🏭','Travaillez sur les lignes de production.'),
  J('magasinier','Magasinier','entrepot_loginova','technique',80,7,15,'delivery',null,'forme','📦','Préparez et livrez les commandes.'),
  J('cariste','Cariste','depot_portuaire','technique',90,7,16,'timing','btp','mecanique','🚜','Conduisez le chariot élévateur du dépôt.'),
  J('chauffeur_poids_lourd','Chauffeur poids lourd','depot_portuaire','technique',130,6,17,'delivery','permis','conduite','🚚','Acheminez les marchandises dans la région.'),
  J('technicien_maintenance','Technicien de maintenance','usine_mecapro','technique',125,8,17,'timing','mecanique','mecanique','⚙️','Maintenez les machines en état de marche.'),
  J('agent_tri','Agent de tri','entrepot_loginova','technique',70,6,14,'service',null,'forme','♻️','Triez et orientez les colis.'),
  J('banquier','Banquier','banque','bureau',160,9,17,'quiz','finance','finance','🏦','Conseillez les clients de la Banque Nova.'),
  J('conseiller_financier','Conseiller financier','banque','bureau',190,9,18,'quiz','finance','finance','📈','Gérez les portefeuilles et investissements.'),
  J('comptable','Comptable','siege_novacorp','bureau',140,9,17,'quiz','finance','finance','🧾','Tenez les comptes de NovaCorp.'),
  J('developpeur','Développeur','siege_novacorp','bureau',200,9,18,'quiz','informatique','informatique','💻','Développez les applications de NovaCorp.'),
  J('graphiste','Graphiste','siege_novacorp','bureau',130,10,18,'timing','informatique','informatique','🎨','Créez identités visuelles et maquettes.'),
  J('secretaire','Secrétaire','mairie','bureau',80,8,16,'quiz',null,'charisme','🗂️','Gérez les dossiers et rendez-vous de la mairie.'),
  J('enseignant','Enseignant','lycee_lilas','bureau',120,8,16,'quiz','enseignement','charisme','👩‍🏫','Transmettez vos connaissances aux élèves.'),
  J('professeur','Professeur','universite','bureau',180,9,18,'quiz','enseignement','informatique','🎓','Enseignez et encadrez les étudiants.'),
  J('chercheur','Chercheur','universite','bureau',170,9,18,'quiz','enseignement','informatique','🔬','Menez des travaux de recherche.'),
  J('agent_immobilier','Agent immobilier','agence_horizon','bureau',110,9,18,'quiz','commerce','charisme','🏠','Vendez et louez des biens immobiliers.'),
  J('journaliste','Journaliste','siege_novacorp','bureau',100,9,18,'quiz',null,'charisme','📰','Rédigez les actualités de Nova-Vie.'),
  J('community_manager','Community manager','siege_novacorp','bureau',95,10,18,'quiz','informatique','charisme','📱','Animez les réseaux sociaux de NovaCorp.'),
];
export const JOB_BY_ID = Object.fromEntries(JOBS.map(j=>[j.id,j]));
export const JOB_CATEGORIES = {
  restauration:{ name:'Restauration & Hôtellerie', color:'#f59e0b', icon:'🍽️' },
  commerce:{ name:'Commerce & Vente', color:'#10b981', icon:'🛍️' },
  sante:{ name:'Santé & Social', color:'#ef4444', icon:'🩺' },
  securite:{ name:'Sécurité & Services publics', color:'#3b82f6', icon:'🛡️' },
  technique:{ name:'Technique & Industrie', color:'#f97316', icon:'🔧' },
  bureau:{ name:'Bureau, Finance & Création', color:'#8b5cf6', icon:'💼' },
};

export const CERTS = [
  { id:'permis', name:'Permis B', cost:180, duration:60, building:'ecole_bellevue', skill:'conduite', icon:'🚗', desc:'Autorise la conduite et les métiers de chauffeur.' },
  { id:'cuisine', name:'CAP Cuisine', cost:120, duration:90, building:'ecole_bellevue', skill:'cuisine', icon:'🍳', desc:'Formation aux bases de la cuisine professionnelle.' },
  { id:'mecanique', name:'CAP Mécanique', cost:140, duration:90, building:'lycee_lilas', skill:'mecanique', icon:'🔧', desc:'Entretien et réparation des véhicules.' },
  { id:'secourisme', name:'PSC1 Secourisme', cost:90, duration:60, building:'ecole_bellevue', skill:'sante', icon:'⛑️', desc:'Gestes de premiers secours et sécurité.' },
  { id:'informatique', name:'Certification Numérique', cost:220, duration:120, building:'universite', skill:'informatique', icon:'💻', desc:'Développement, design et outils numériques.' },
  { id:'finance', name:'Certification Finance', cost:200, duration:120, building:'universite', skill:'finance', icon:'📈', desc:'Comptabilité, banque et investissements.' },
  { id:'sante', name:'Diplôme Santé', cost:350, duration:180, building:'universite', skill:'sante', icon:'🩺', desc:'Formation aux métiers du soin.' },
  { id:'commerce', name:'Certification Vente', cost:100, duration:60, building:'lycee_lilas', skill:'charisme', icon:'🛍️', desc:'Techniques de vente et relation client.' },
  { id:'btp', name:'Habilitation BTP', cost:160, duration:90, building:'lycee_lilas', skill:'mecanique', icon:'🦺', desc:'Sécurité sur les chantiers et en industrie.' },
  { id:'enseignement', name:'CAP Enseignement', cost:180, duration:120, building:'universite', skill:'charisme', icon:'🎓', desc:'Pédagogie et animation de groupe.' },
];
export const CERT_BY_ID = Object.fromEntries(CERTS.map(c=>[c.id,c]));

export const PROPERTIES = [
  { id:'studio_lilas', buildingId:'res_lilas', name:'Studio des Lilas', district:'Quartier des Lilas', price:32000, rent:95, surface:28, beds:1, icon:'🏢', gradient:'linear-gradient(135deg,#4f8cff,#7c5cff)', desc:'Votre premier chez-vous : cosy et bien situé.' },
  { id:'appart_republique', buildingId:'res_republique', name:'Appartement République', district:'Centre-ville', price:78000, rent:140, surface:55, beds:2, icon:'🏙️', gradient:'linear-gradient(135deg,#0ea5e9,#2563eb)', desc:'En plein centre, à deux pas de la mairie et des commerces.' },
  { id:'appart_marina', buildingId:'res_marina', name:'Appartement Marina', district:'Quartier du Port', price:120000, rent:180, surface:70, beds:2, icon:'🌊', gradient:'linear-gradient(135deg,#06b6d4,#0e7490)', desc:'Vue dégagée sur le port et la marina.' },
  { id:'gite_st_clair', buildingId:'gite_st_clair', name:'Gîte Saint-Clair', district:'Village de Saint-Clair', price:95000, rent:120, surface:80, beds:2, icon:'🏡', gradient:'linear-gradient(135deg,#84cc16,#3f6212)', desc:'Une maison de village au calme, idéale pour se ressourcer.' },
  { id:'maison_bellevue', buildingId:'maison_bellevue', name:'Maison Bellevue', district:'Bellevue', price:145000, rent:190, surface:95, beds:3, icon:'🏠', gradient:'linear-gradient(135deg,#f59e0b,#b45309)', desc:'Maison familiale avec jardin, proche du parc et de l’école.' },
  { id:'villa_dunes', buildingId:'villa_dunes', name:'Villa des Dunes', district:'Les Dunes', price:290000, rent:320, surface:160, beds:4, icon:'🏖️', gradient:'linear-gradient(135deg,#f472b6,#7c3aed)', desc:'Villa de standing avec terrasse, à quelques pas de la plage.' },
];
export const PROPERTY_BY_ID = Object.fromEntries(PROPERTIES.map(p=>[p.id,p]));

export const BUSINESS_TYPES = [
  { id:'foodtruck', name:'Food Truck', icon:'🚚', cost:1500, base:110, stockCost:80, desc:'Un petit camion de street-food pour démarrer.' },
  { id:'cafe', name:'Café de quartier', icon:'☕', cost:5000, base:260, stockCost:180, desc:'Un café chaleureux avec terrasse.' },
  { id:'salon', name:'Salon de coiffure', icon:'💇', cost:7500, base:320, stockCost:200, desc:'Un salon tendance et fidèle.' },
  { id:'boutique', name:'Boutique en ligne', icon:'👗', cost:9000, base:380, stockCost:250, desc:'Une boutique e-commerce à fort potentiel.' },
  { id:'agence', name:'Agence de services', icon:'🏢', cost:12000, base:520, stockCost:300, desc:'Services aux entreprises et aux particuliers.' },
  { id:'restaurant', name:'Restaurant', icon:'🍽️', cost:15000, base:680, stockCost:400, desc:'Un restaurant complet avec salle et terrasse.' },
];

export const STOCKS = [
  { id:'NOVA', name:'NovaCorp', price:42.5, sector:'Technologie', color:'#6366f1' },
  { id:'BQN', name:'Banque Nova', price:68.2, sector:'Finance', color:'#10b981' },
  { id:'AGV', name:'AgroVal', price:24.8, sector:'Agroalimentaire', color:'#f59e0b' },
  { id:'MEC', name:'MécaPro', price:55.1, sector:'Industrie', color:'#f97316' },
  { id:'TRN', name:'TransPort', price:31.4, sector:'Transport', color:'#0ea5e9' },
  { id:'IMM', name:'Horizon Immo', price:88.0, sector:'Immobilier', color:'#ec4899' },
];

export const TRAVEL = [
  { id:'centre', name:'Centre-ville', icon:'🏙️', x:1180, y:985, cost:0, minutes:5, desc:'Hôtel de Ville, banques, commerces.' },
  { id:'bellevue', name:'Bellevue', icon:'🏡', x:640, y:2110, cost:12, minutes:10, desc:'Votre quartier résidentiel.' },
  { id:'campagne', name:'Campagne du Val-Vert', icon:'🌾', x:570, y:470, cost:25, minutes:25, desc:'Fermes, champs et grand air.' },
  { id:'village', name:'Village de Saint-Clair', icon:'⛪', x:2390, y:470, cost:30, minutes:30, desc:'Petit village authentique.' },
  { id:'industrie', name:'Zone Industrielle', icon:'🏭', x:2280, y:2110, cost:18, minutes:15, desc:'Usines, entrepôts et garage.' },
  { id:'port', name:'Quartier du Port', icon:'⚓', x:3330, y:985, cost:20, minutes:20, desc:'Hôtels, clinique et marina.' },
  { id:'plage', name:'Plage des Embruns', icon:'🏖️', x:3760, y:2200, cost:22, minutes:20, desc:'Sable fin, océan et farniente.' },
];

export const LOAN_OFFERS = [
  { id:'micro', name:'Micro-crédit', amount:1000, weeks:12, rate:0.08, desc:'Pour un projet rapide ou une formation.' },
  { id:'perso', name:'Crédit personnel', amount:3000, weeks:24, rate:0.12, desc:'Financer un véhicule ou un commerce.' },
  { id:'pro', name:'Crédit professionnel', amount:8000, weeks:36, rate:0.15, desc:'Développer votre entreprise.' },
];

export const VEHICLE_MODELS = [
  { id:'compacte', name:'Compacte Citadine', price:0, color:'#e76f51', speed:1.0, icon:'🚗', desc:'Votre première voiture, fiable et économique.' },
  { id:'berline', name:'Berline Nova', price:18500, color:'#264653', speed:1.25, icon:'🚘', desc:'Confort, vitesse et coffre spacieux.' },
  { id:'suv', name:'SUV Aventura', price:32000, color:'#2a9d8f', speed:1.15, icon:'🚙', desc:'Idéal pour la campagne et les chemins.' },
  { id:'sport', name:'Coupé Éclair', price:58000, color:'#e63946', speed:1.55, icon:'🏎️', desc:'Pour les amateurs de sensations fortes.' },
];

export const MENU_ITEMS = {
  cafe_lumiere: [
    { id:'cafe', name:'Café crème', price:3.5, hunger:4, thirst:22, mood:6, icon:'☕' },
    { id:'croissant', name:'Croissant beurre', price:2.5, hunger:18, thirst:2, mood:5, icon:'🥐' },
    { id:'brunch', name:'Brunch complet', price:16, hunger:52, thirst:25, mood:12, icon:'🍳' },
  ],
  restaurant_gourmet: [
    { id:'menu', name:'Menu du Gourmet', price:32, hunger:70, thirst:20, mood:18, icon:'🍽️' },
    { id:'plat', name:'Plat du jour', price:19, hunger:48, thirst:10, mood:10, icon:'🥘' },
    { id:'dessert', name:'Dessert maison', price:8, hunger:18, thirst:4, mood:10, icon:'🍮' },
  ],
  pizzeria_bella: [
    { id:'pizza', name:'Pizza Margherita', price:12, hunger:48, thirst:8, mood:10, icon:'🍕' },
    { id:'pizza4', name:'Pizza 4 fromages', price:15, hunger:58, thirst:8, mood:12, icon:'🍕' },
    { id:'tiramisu', name:'Tiramisu', price:6, hunger:16, thirst:4, mood:9, icon:'🍰' },
  ],
  brasserie_port: [
    { id:'burger', name:'Burger du Port', price:14, hunger:52, thirst:10, mood:10, icon:'🍔' },
    { id:'moules', name:'Moules-frites', price:17, hunger:56, thirst:8, mood:11, icon:'🍟' },
    { id:'biere', name:'Pinte artisanale', price:6, hunger:2, thirst:20, mood:12, icon:'🍺' },
  ],
  boulangerie_st_clair: [
    { id:'baguette', name:'Baguette tradition', price:1.5, hunger:20, thirst:0, mood:4, icon:'🥖' },
    { id:'sandwich', name:'Sandwich fermier', price:6.5, hunger:38, thirst:6, mood:6, icon:'🥪' },
    { id:'tarte', name:'Tarte aux pommes', price:4.5, hunger:20, thirst:2, mood:7, icon:'🥧' },
  ],
  auberge_village: [
    { id:'potee', name:'Potée du terroir', price:18, hunger:62, thirst:12, mood:14, icon:'🍲' },
    { id:'galette', name:'Galette complète', price:10, hunger:40, thirst:8, mood:9, icon:'🥞' },
  ],
};

export const SHOP_ITEMS = [
  { id:'sandwich', name:'Sandwich', price:4.5, hunger:32, thirst:4, icon:'🥪' },
  { id:'eau', name:'Bouteille d’eau', price:1.2, thirst:28, icon:'💧' },
  { id:'cafe', name:'Café à emporter', price:2.5, thirst:16, energy:8, icon:'☕' },
  { id:'courses', name:'Panier de courses', price:24, hunger:45, thirst:30, mood:4, icon:'🛒', gives:{ sandwich:2, eau:3, cafe:1, fruits:2 } },
  { id:'fruits', name:'Panier de fruits', price:6, hunger:22, thirst:10, mood:3, icon:'🍎' },
];

export const FIRST_NAMES_M = ['Lucas','Hugo','Nathan','Louis','Gabriel','Jules','Adam','Raphaël','Arthur','Théo','Ethan','Noah','Tom','Sacha','Paul','Antoine','Maxime','Baptiste','Clément','Mathis','Enzo','Léo','Victor','Simon','Romain','Julien','Thomas','Alexandre','Benjamin','Florian'];
export const FIRST_NAMES_F = ['Emma','Léa','Chloé','Manon','Camille','Sarah','Inès','Louise','Jade','Alice','Lina','Mila','Zoé','Juliette','Clara','Anaïs','Élise','Margaux','Pauline','Marine','Lucie','Charlotte','Amandine','Noémie','Océane','Maëlle','Aurélie','Céline','Sophie','Émilie'];
export const LAST_NAMES = ['Martin','Bernard','Dubois','Thomas','Robert','Richard','Petit','Durand','Leroy','Moreau','Simon','Laurent','Lefebvre','Michel','Garcia','David','Bertrand','Roux','Vincent','Fournier','Morel','Girard','André','Mercier','Blanc','Guerin','Boyer','Chevalier','François','Legrand','Garnier','Faure','Rousseau','Blanchard','Guerin','Muller','Henry','Roussel','Nicolas','Perrin','Morin','Mathieu','Clement','Gauthier','Dumont','Lopez','Fontaine','Rousseau','Charpentier','Barbier'];
export const PERSONALITIES = ['Ambitieux','Calme','Extraverti','Créatif','Empathique','Réservé','Optimiste','Perfectionniste','Aventurier','Généreux','Drôle','Sérieux'];
export const CHARACTERS = ['Travailleur','Sociable','Romantique','Indépendant','Fidèle','Impulsif','Patient','Curieux','Organisé','Rêveur','Sportif','Gourmand'];
export const HAIR_COLORS = ['#2b1d14','#4a2f1b','#7a4a21','#b07a3c','#d9b26f','#1c1c1c','#8b3a2b','#c9c9c9'];
export const SKIN_TONES = ['#f3c9a5','#e8b48c','#d49a6a','#b97a4e','#8d5a3b','#6b4226'];
export const SHIRT_COLORS = ['#2a9d8f','#e76f51','#457b9d','#8e44ad','#f4a261','#264653','#e63946','#2d6a4f','#f72585','#3a86ff','#ffbe0b','#6d597a'];
export const PANTS_COLORS = ['#264653','#1d3557','#3d405b','#2b2d42','#4a4e69','#5c4033','#22223b'];

export const SOCIAL_POSTS = [
  { text:'Nouvelle terrasse au Café Lumière ☕ Qui vient prendre un brunch ce week-end ?', tags:'#NovaVie #CaféLumière' },
  { text:'Le marché de Saint-Clair avait des fraises incroyables ce matin 🍓', tags:'#Village #SaintClair' },
  { text:'Quelqu’un sait si le Cinéma Lumière passe le nouveau film ce soir ? 🎬', tags:'#Cinéma #Sortie' },
  { text:'Embouteillage sur l’Avenue Centrale… pensez à passer par la Rue des Lilas 🚗', tags:'#NovaVie #Circulation' },
  { text:'La plage des Embruns au coucher du soleil, c’est vraiment magique 🌅', tags:'#Plage #NovaVie' },
  { text:'Recrutement en cours chez NovaCorp ! Développeurs, graphistes… allez voir l’app Emplois 💼', tags:'#Emploi #NovaCorp' },
  { text:'Le nouveau menu du Gourmet est une tuerie. Mention spéciale au dessert 🍮', tags:'#Restaurant #Gourmet' },
  { text:'Séance de sport terminée à FitZone 💪 Qui me rejoint demain matin ?', tags:'#Sport #FitZone' },
  { text:'Petit passage à la Banque Nova pour mon premier investissement 📈', tags:'#Finance #BanqueNova' },
  { text:'La brocante du parc Bellevue dimanche matin, venez nombreux ! 🛍️', tags:'#Bellevue #Parc' },
];

export const DIALOGUE_LINES = {
  greet: ['Salut ! Comment ça va ?','Hey, content(e) de te voir !','Bonjour ! Belle journée, non ?','Oh, salut ! Tu tombes bien.','Coucou ! Quoi de neuf ?'],
  chat: ['La ville bouge pas mal en ce moment, tu ne trouves pas ?','J’ai entendu dire que le Café Lumière cherchait du monde.','Tu as visité le nouveau parc des Sciences ?','Franchement, cette semaine au travail était intense.','On devrait se faire un ciné un de ces quatre !','Tu connais un bon restaurant dans le coin ?','Le marché du village est vraiment sympa le samedi.','J’adore me promener à la plage le soir.'],
  compliment: ['Oh, merci ! Ça me fait vraiment plaisir 😊','C’est gentil tout plein, ça !','Tu vas me faire rougir…','Merci, toi aussi tu as la classe !'],
  coffee: ['Avec plaisir pour un café ! ☕','Bonne idée, je t’invite la prochaine fois.','J’accepte volontiers, merci !'],
  flirt: ['Hmm, tu me plais bien aussi… 😊','Tu es sûr(e) de toi, là ? J’aime bien ça.','On se rapproche, on dirait…','Je dois avouer que je pense souvent à toi.'],
  flirtFail: ['Oh… on se connaît à peine, non ?','Je préfère qu’on apprenne d’abord à se connaître.','Haha, tu vas vite en besogne !'],
  friend: ['Carrément ! On est amis maintenant 🤝','J’espérais que tu me le demandes !','Avec joie, compte sur moi.'],
  date: ['Oui ! Retrouvons-nous ce soir au Café Lumière ? 💕','J’accepte avec grand plaisir.','Rien ne me ferait plus plaisir !'],
  proposal: ['Oui… OUI ! Je veux passer ma vie avec toi ! 💍','Je dis oui ! Tu me rends tellement heureux/heureuse.'],
  married: ['Je suis déjà marié(e), désolé(e)…','Mon cœur est déjà pris, tu sais.'],
  help: ['Merci infiniment, ça m’aide énormément 🙏','Tu es vraiment quelqu’un de bien.'],
  baby: ['Un bébé ?! J’en rêve… Allons fonder notre famille ! 👶','Oui, construisons notre famille ensemble.'],
};
