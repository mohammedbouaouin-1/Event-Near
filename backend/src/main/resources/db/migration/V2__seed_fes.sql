-- Données initiales (Fès-Meknès et référentiels)

INSERT INTO cities (name, region, active) VALUES
    ('Fès',        'Fès-Meknès',                TRUE),
    ('Meknès',     'Fès-Meknès',                TRUE),
    ('Ifrane',     'Fès-Meknès',                TRUE),
    ('Sefrou',     'Fès-Meknès',                TRUE),
    ('Rabat',      'Rabat-Salé-Kénitra',        FALSE),
    ('Casablanca', 'Casablanca-Settat',         FALSE),
    ('Marrakech',  'Marrakech-Safi',            FALSE),
    ('Tanger',     'Tanger-Tétouan-Al Hoceïma', FALSE);

INSERT INTO event_types (name, slug, description) VALUES
    ('Mariage',                 'mariage',                 'Cérémonies et réceptions de mariage'),
    ('Anniversaire',            'anniversaire',            'Fêtes d''anniversaire privées'),
    ('Fiançailles',             'fiancailles',             'Cérémonies de fiançailles et khotba'),
    ('Conférence',              'conference',              'Conférences, colloques et forums'),
    ('Séminaire',               'seminaire',               'Séminaires d''entreprise et team building'),
    ('Graduation',              'graduation',              'Remises de diplômes et cérémonies académiques'),
    ('Événement professionnel', 'evenement-professionnel', 'Lancements de produits, galas et rencontres B2B');

INSERT INTO categories (name, slug, icon, description) VALUES
    ('Salle des fêtes',        'salle',          'building',  'Salles de réception, riads, hôtels et espaces'),
    ('Traiteur',               'traiteur',       'utensils',  'Restauration événementielle, buffets et service'),
    ('DJ & Animation',         'dj-animation',   'music',     'DJ, orchestres, groupes musicaux et animateurs'),
    ('Photographe & Vidéaste', 'photo-video',    'camera',    'Reportage photo, film et couverture drone'),
    ('Décoration',             'decoration',     'sparkles',  'Scénographie, fleurs, tables et éclairage'),
    ('Pâtisserie',             'patisserie',     'cake',      'Gâteaux de cérémonie, pièces montées et douceurs'),
    ('Audiovisuel & Matériel', 'audiovisuel',    'mic',       'Sonorisation, écrans, projecteurs et mobilier'),
    ('Transport',              'transport',      'car',       'Voitures de cérémonie et navettes invités');
