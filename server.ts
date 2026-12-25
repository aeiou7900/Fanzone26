import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Canonical rivalry map kept server-authoritative for matchmaking
const RIVALRIES: Record<string, string[]> = {
  // Football - World Cup (48 nations)
  'argentina-fc': ['brazil-fc', 'france-fc', 'england-fc'],
  'brazil-fc': ['argentina-fc', 'france-fc', 'germany-fc'],
  'france-fc': ['argentina-fc', 'england-fc', 'germany-fc'],
  'spain-fc': ['portugal-fc', 'germany-fc', 'italy-fc'],
  'england-fc': ['germany-fc', 'france-fc', 'argentina-fc', 'scotland-fc'],
  'germany-fc': ['england-fc', 'netherlands-fc', 'italy-fc'],
  'portugal-fc': ['spain-fc', 'france-fc'],
  'netherlands-fc': ['germany-fc', 'argentina-fc', 'belgium-fc'],
  'italy-fc': ['germany-fc', 'spain-fc', 'france-fc'],
  'belgium-fc': ['netherlands-fc', 'france-fc'],
  'croatia-fc': ['serbia-fc', 'france-fc', 'argentina-fc'],
  'uruguay-fc': ['argentina-fc', 'brazil-fc'],
  'colombia-fc': ['brazil-fc', 'argentina-fc', 'ecuador-fc'],
  'morocco-fc': ['algeria-fc', 'spain-fc', 'portugal-fc'],
  'japan-fc': ['korea-fc', 'australia-fc'],
  'korea-fc': ['japan-fc', 'iran-fc'],
  'usa-fc': ['mexico-fc', 'canada-fc', 'england-fc'],
  'mexico-fc': ['usa-fc', 'argentina-fc', 'canada-fc'],
  'canada-fc': ['usa-fc', 'mexico-fc'],
  'senegal-fc': ['egypt-fc', 'morocco-fc'],
  'nigeria-fc': ['ghana-fc', 'cameroon-fc', 'ivory-coast-fc'],
  'egypt-fc': ['senegal-fc', 'algeria-fc', 'morocco-fc'],
  'ivory-coast-fc': ['nigeria-fc', 'ghana-fc'],
  'algeria-fc': ['morocco-fc', 'tunisia-fc', 'egypt-fc'],
  'cameroon-fc': ['nigeria-fc', 'ghana-fc'],
  'tunisia-fc': ['algeria-fc', 'morocco-fc'],
  'ghana-fc': ['nigeria-fc', 'uruguay-fc', 'cameroon-fc'],
  'switzerland-fc': ['germany-fc', 'serbia-fc', 'austria-fc'],
  'denmark-fc': ['sweden-fc', 'norway-fc', 'england-fc'],
  'austria-fc': ['germany-fc', 'switzerland-fc'],
  'poland-fc': ['germany-fc', 'ukraine-fc'],
  'ukraine-fc': ['poland-fc', 'italy-fc'],
  'turkey-fc': ['croatia-fc', 'austria-fc'],
  'scotland-fc': ['england-fc', 'wales-fc'],
  'wales-fc': ['england-fc', 'scotland-fc'],
  'serbia-fc': ['croatia-fc', 'switzerland-fc'],
  'norway-fc': ['sweden-fc', 'denmark-fc'],
  'sweden-fc': ['denmark-fc', 'norway-fc'],
  'ecuador-fc': ['colombia-fc', 'peru-fc'],
  'chile-fc': ['argentina-fc', 'peru-fc'],
  'peru-fc': ['chile-fc', 'ecuador-fc'],
  'paraguay-fc': ['argentina-fc', 'brazil-fc'],
  'australia-fc': ['japan-fc', 'nz-fc'],
  'iran-fc': ['korea-fc', 'saudi-fc', 'usa-fc'],
  'saudi-fc': ['iran-fc', 'qatar-fc'],
  'qatar-fc': ['saudi-fc', 'iran-fc'],
  'nz-fc': ['australia-fc', 'costa-rica-fc'],
  'costa-rica-fc': ['mexico-fc', 'usa-fc'],
  // Football - Premier League
  'arsenal': ['tottenham', 'chelsea', 'man-united'],
  'aston-villa': ['wolves', 'newcastle'],
  'bournemouth': ['brighton', 'crystal-palace'],
  'brentford': ['fulham', 'chelsea'],
  'brighton': ['crystal-palace', 'bournemouth'],
  'burnley': ['leeds-united', 'man-united'],
  'chelsea': ['arsenal', 'tottenham', 'fulham'],
  'crystal-palace': ['brighton', 'west-ham'],
  'everton': ['liverpool', 'man-united'],
  'fulham': ['chelsea', 'brentford'],
  'leeds-united': ['man-united', 'burnley'],
  'liverpool': ['man-united', 'everton', 'man-city'],
  'man-city': ['man-united', 'liverpool', 'arsenal'],
  'man-united': ['liverpool', 'man-city', 'arsenal', 'leeds-united'],
  'newcastle': ['sunderland', 'aston-villa'],
  'nottingham-forest': ['aston-villa', 'wolves'],
  'sunderland': ['newcastle', 'leeds-united'],
  'tottenham': ['arsenal', 'chelsea', 'west-ham'],
  'west-ham': ['tottenham', 'chelsea'],
  'wolves': ['aston-villa', 'nottingham-forest'],
  // Football - La Liga
  'alaves': ['athletic-club', 'real-sociedad'],
  'athletic-club': ['real-sociedad', 'real-madrid'],
  'atletico-madrid': ['real-madrid', 'barcelona'],
  'barcelona': ['real-madrid', 'espanyol', 'atletico-madrid'],
  'celta-vigo': ['sevilla', 'valencia'],
  'elche': ['valencia', 'villarreal'],
  'espanyol': ['barcelona', 'girona'],
  'getafe': ['rayo-vallecano', 'atletico-madrid'],
  'girona': ['barcelona', 'espanyol'],
  'levante': ['valencia', 'villarreal'],
  'mallorca': ['valencia', 'espanyol'],
  'osasuna': ['athletic-club', 'real-sociedad'],
  'rayo-vallecano': ['getafe', 'real-madrid'],
  'real-betis': ['sevilla', 'atletico-madrid'],
  'real-madrid': ['barcelona', 'atletico-madrid'],
  'real-oviedo': ['athletic-club', 'celta-vigo'],
  'real-sociedad': ['athletic-club', 'osasuna'],
  'sevilla': ['real-betis', 'valencia'],
  'valencia': ['villarreal', 'levante', 'real-madrid'],
  'villarreal': ['valencia', 'levante'],
  // Football - Bundesliga
  'augsburg': ['bayern-munich', 'stuttgart'],
  'bayer-leverkusen': ['fc-koln', 'bayern-munich'],
  'bayern-munich': ['borussia-dortmund', 'bayer-leverkusen', 'rb-leipzig'],
  'borussia-dortmund': ['bayern-munich', 'monchengladbach'],
  'monchengladbach': ['fc-koln', 'borussia-dortmund'],
  'eintracht-frankfurt': ['mainz-05', 'bayern-munich'],
  'freiburg': ['stuttgart', 'mainz-05'],
  'hamburger-sv': ['st-pauli', 'werder-bremen'],
  'heidenheim': ['stuttgart', 'augsburg'],
  'hoffenheim': ['stuttgart', 'mainz-05'],
  'fc-koln': ['monchengladbach', 'bayer-leverkusen'],
  'rb-leipzig': ['bayern-munich', 'borussia-dortmund'],
  'mainz-05': ['eintracht-frankfurt', 'freiburg'],
  'st-pauli': ['hamburger-sv', 'werder-bremen'],
  'stuttgart': ['freiburg', 'bayern-munich'],
  'union-berlin': ['rb-leipzig', 'hamburger-sv'],
  'werder-bremen': ['hamburger-sv', 'wolfsburg'],
  'wolfsburg': ['werder-bremen', 'eintracht-frankfurt'],
  // Football - Serie A
  'ac-milan': ['inter-milan', 'juventus'],
  'atalanta': ['ac-milan', 'inter-milan'],
  'bologna': ['fiorentina', 'parma'],
  'cagliari': ['napoli', 'sassuolo'],
  'como': ['ac-milan', 'atalanta'],
  'cremonese': ['parma', 'atalanta'],
  'fiorentina': ['juventus', 'bologna', 'pisa'],
  'genoa': ['torino', 'juventus'],
  'hellas-verona': ['napoli', 'bologna'],
  'inter-milan': ['ac-milan', 'juventus'],
  'juventus': ['inter-milan', 'ac-milan', 'torino', 'fiorentina'],
  'lazio': ['as-roma', 'napoli'],
  'lecce': ['napoli', 'as-roma'],
  'napoli': ['juventus', 'as-roma', 'inter-milan'],
  'parma': ['bologna', 'cremonese'],
  'pisa': ['fiorentina', 'genoa'],
  'as-roma': ['lazio', 'napoli', 'juventus'],
  'sassuolo': ['bologna', 'parma'],
  'torino': ['juventus', 'genoa'],
  'udinese': ['hellas-verona', 'atalanta'],
  // Football - Ligue 1
  'angers': ['nantes', 'rennes'],
  'auxerre': ['lyon', 'metz'],
  'brest': ['rennes', 'lorient'],
  'le-havre': ['lens', 'lille'],
  'lens': ['lille', 'psg'],
  'lille': ['lens', 'psg'],
  'lorient': ['brest', 'rennes'],
  'lyon': ['marseille', 'psg'],
  'marseille': ['psg', 'lyon', 'monaco'],
  'metz': ['strasbourg', 'auxerre'],
  'monaco': ['nice', 'marseille', 'psg'],
  'nantes': ['rennes', 'angers'],
  'nice': ['monaco', 'marseille'],
  'paris-fc': ['psg', 'lyon'],
  'psg': ['marseille', 'paris-fc', 'lyon'],
  'rennes': ['nantes', 'brest'],
  'strasbourg': ['metz', 'lyon'],
  'toulouse': ['marseille', 'nice'],
  // Football - UEFA Champions League (UCL) additional European clubs
  'benfica': ['fc-porto', 'sporting-cp'],
  'sporting-cp': ['benfica', 'fc-porto'],
  'fc-porto': ['benfica', 'sporting-cp'],
  'ajax': ['psv', 'feyenoord'],
  'psv': ['ajax', 'feyenoord'],
  'feyenoord': ['ajax', 'psv'],
  'celtic': ['arsenal', 'rangers'],
  'club-brugge': ['ajax', 'psv'],
  'galatasaray': ['bayern-munich', 'man-united'],
  'rb-salzburg': ['bayern-munich', 'rb-leipzig'],
  'shakhtar': ['real-madrid', 'barcelona'],
  // Football - Major League Soccer (MLS)
  'mls-atlanta': ['mls-orlando', 'mls-charlotte'],
  'mls-austin': ['mls-dallas', 'mls-houston'],
  'mls-montreal': ['mls-toronto', 'mls-vancouver'],
  'mls-charlotte': ['mls-atlanta', 'mls-dc'],
  'mls-chicago': ['mls-st-louis', 'mls-columbus'],
  'mls-colorado': ['mls-salt-lake', 'mls-sporting-kc'],
  'mls-columbus': ['mls-cincinnati', 'mls-chicago'],
  'mls-dc': ['mls-ny-red-bulls', 'mls-philadelphia'],
  'mls-cincinnati': ['mls-columbus', 'mls-nashville'],
  'mls-dallas': ['mls-houston', 'mls-austin'],
  'mls-houston': ['mls-dallas', 'mls-austin'],
  'mls-miami': ['mls-orlando', 'mls-lafc', 'mls-nycfc'],
  'mls-la-galaxy': ['mls-lafc', 'mls-san-jose'],
  'mls-lafc': ['mls-la-galaxy', 'mls-miami', 'mls-san-diego'],
  'mls-minnesota': ['mls-sporting-kc', 'mls-chicago'],
  'mls-nashville': ['mls-atlanta', 'mls-cincinnati'],
  'mls-new-england': ['mls-nycfc', 'mls-ny-red-bulls'],
  'mls-nycfc': ['mls-ny-red-bulls', 'mls-miami'],
  'mls-ny-red-bulls': ['mls-nycfc', 'mls-dc'],
  'mls-orlando': ['mls-miami', 'mls-atlanta'],
  'mls-philadelphia': ['mls-nycfc', 'mls-dc'],
  'mls-portland': ['mls-seattle', 'mls-vancouver'],
  'mls-salt-lake': ['mls-colorado', 'mls-sporting-kc'],
  'mls-san-diego': ['mls-lafc', 'mls-la-galaxy'],
  'mls-san-jose': ['mls-la-galaxy', 'mls-lafc'],
  'mls-seattle': ['mls-portland', 'mls-vancouver'],
  'mls-sporting-kc': ['mls-st-louis', 'mls-salt-lake'],
  'mls-st-louis': ['mls-sporting-kc', 'mls-chicago'],
  'mls-toronto': ['mls-montreal', 'mls-columbus'],
  'mls-vancouver': ['mls-seattle', 'mls-portland', 'mls-toronto'],
  // Football - Indian Super League (ISL)
  'isl-mohun-bagan': ['isl-east-bengal', 'isl-mohammedan', 'isl-mumbai-city'],
  'isl-east-bengal': ['isl-mohun-bagan', 'isl-mohammedan', 'isl-bengaluru'],
  'isl-mohammedan': ['isl-mohun-bagan', 'isl-east-bengal', 'isl-inter-kashi'],
  'isl-mumbai-city': ['isl-mohun-bagan', 'isl-goa', 'isl-bengaluru'],
  'isl-bengaluru': ['isl-kerala-blasters', 'isl-chennaiyin', 'isl-mumbai-city'],
  'isl-kerala-blasters': ['isl-bengaluru', 'isl-chennaiyin', 'isl-mohun-bagan'],
  'isl-goa': ['isl-mumbai-city', 'isl-bengaluru', 'isl-odisha'],
  'isl-chennaiyin': ['isl-bengaluru', 'isl-kerala-blasters', 'isl-hyderabad'],
  'isl-odisha': ['isl-goa', 'isl-jamshedpur', 'isl-northeast'],
  'isl-northeast': ['isl-odisha', 'isl-jamshedpur', 'isl-east-bengal'],
  'isl-jamshedpur': ['isl-odisha', 'isl-northeast', 'isl-mohun-bagan'],
  'isl-punjab': ['isl-bengaluru', 'isl-mohun-bagan', 'isl-inter-kashi'],
  'isl-hyderabad': ['isl-chennaiyin', 'isl-goa', 'isl-bengaluru'],
  'isl-inter-kashi': ['isl-mohammedan', 'isl-punjab', 'isl-east-bengal'],
  // Cricket - World Cup & IPL
  'india-cricket': ['pakistan-cricket', 'australia-cricket', 'england-cricket'],
  'pakistan-cricket': ['india-cricket', 'australia-cricket', 'afg-cricket'],
  'australia-cricket': ['england-cricket', 'india-cricket', 'nz-cricket'],
  'england-cricket': ['australia-cricket', 'india-cricket', 'ire-cricket'],
  'nz-cricket': ['australia-cricket', 'england-cricket', 'india-cricket'],
  'sa-cricket': ['australia-cricket', 'india-cricket', 'england-cricket'],
  'sl-cricket': ['india-cricket', 'ban-cricket'],
  'wi-cricket': ['england-cricket', 'australia-cricket', 'india-cricket'],
  'ban-cricket': ['sl-cricket', 'india-cricket', 'afg-cricket'],
  'afg-cricket': ['pakistan-cricket', 'ban-cricket', 'australia-cricket'],
  'ire-cricket': ['england-cricket', 'sco-cricket'],
  'zim-cricket': ['sa-cricket', 'ban-cricket'],
  'ned-cricket': ['sa-cricket', 'sco-cricket'],
  'sco-cricket': ['england-cricket', 'ire-cricket', 'ned-cricket'],
  'nep-cricket': ['india-cricket', 'uae-cricket', 'oma-cricket'],
  'usa-cricket': ['can-cricket', 'pakistan-cricket'],
  'uae-cricket': ['nep-cricket', 'oma-cricket'],
  'oma-cricket': ['uae-cricket', 'nam-cricket'],
  'nam-cricket': ['sa-cricket', 'zim-cricket'],
  'can-cricket': ['usa-cricket', 'ire-cricket'],
  'csk': ['mi', 'rcb'],
  'dc': ['mi', 'pbks'],
  'gt': ['csk', 'mi', 'rr'],
  'kkr': ['rcb', 'mi', 'srh'],
  'lsg': ['rcb', 'gt'],
  'mi': ['csk', 'rcb', 'gt'],
  'pbks': ['dc', 'rcb'],
  'rr': ['gt', 'rcb'],
  'rcb': ['csk', 'mi', 'kkr'],
  'srh': ['rcb', 'csk', 'kkr'],
  // Cricket - Big Bash League (BBL)
  'bbl-strikers': ['bbl-renegades', 'bbl-scorchers'],
  'bbl-heat': ['bbl-sixers', 'bbl-scorchers'],
  'bbl-hurricanes': ['bbl-stars', 'bbl-heat'],
  'bbl-renegades': ['bbl-stars', 'bbl-strikers'],
  'bbl-stars': ['bbl-renegades', 'bbl-sixers'],
  'bbl-scorchers': ['bbl-sixers', 'bbl-strikers'],
  'bbl-sixers': ['bbl-thunder', 'bbl-scorchers'],
  'bbl-thunder': ['bbl-sixers', 'bbl-stars'],
  // Basketball - World Cup & NBA
  'usa-bball': ['serbia-bball', 'france-bball', 'canada-bball'],
  'serbia-bball': ['usa-bball', 'germany-bball', 'slovenia-bball'],
  'france-bball': ['usa-bball', 'spain-bball', 'germany-bball'],
  'germany-bball': ['serbia-bball', 'usa-bball', 'france-bball'],
  'spain-bball': ['france-bball', 'usa-bball', 'australia-bball'],
  'canada-bball': ['usa-bball', 'france-bball', 'spain-bball'],
  'australia-bball': ['spain-bball', 'usa-bball', 'nz-bball'],
  'lithuania-bball': ['latvia-bball', 'serbia-bball'],
  'latvia-bball': ['lithuania-bball', 'france-bball'],
  'slovenia-bball': ['serbia-bball', 'spain-bball'],
  'italy-bball': ['serbia-bball', 'france-bball'],
  'greece-bball': ['serbia-bball', 'usa-bball'],
  'brazil-bball': ['usa-bball', 'puerto-rico-bball'],
  'puerto-rico-bball': ['dr-bball', 'usa-bball'],
  'dr-bball': ['puerto-rico-bball', 'italy-bball'],
  'japan-bball': ['china-bball', 'philippines-bball'],
  'china-bball': ['japan-bball', 'philippines-bball'],
  'philippines-bball': ['china-bball', 'japan-bball'],
  'nz-bball': ['australia-bball', 'greece-bball'],
  'south-sudan-bball': ['angola-bball', 'serbia-bball'],
  'angola-bball': ['south-sudan-bball', 'egypt-bball'],
  'egypt-bball': ['angola-bball', 'lebanon-bball'],
  'finland-bball': ['germany-bball', 'australia-bball'],
  'montenegro-bball': ['serbia-bball', 'lithuania-bball'],
  'georgia-bball': ['slovenia-bball', 'australia-bball'],
  'mexico-bball': ['usa-bball', 'puerto-rico-bball'],
  'venezuela-bball': ['brazil-bball', 'slovenia-bball'],
  'jordan-bball': ['lebanon-bball', 'egypt-bball'],
  'iran-bball': ['china-bball', 'lebanon-bball'],
  'lebanon-bball': ['jordan-bball', 'france-bball'],
  'cape-verde-bball': ['angola-bball', 'slovenia-bball'],
  'ivory-coast-bball': ['angola-bball', 'spain-bball'],
  'hawks': ['celtics', 'heat'],
  'celtics': ['lakers', 'heat', 'knicks', 'sixers'],
  'nets': ['knicks', 'celtics'],
  'hornets': ['hawks', 'magic'],
  'bulls': ['pistons', 'knicks', 'bucks'],
  'cavaliers': ['warriors', 'pistons'],
  'mavericks': ['spurs', 'rockets', 'suns'],
  'nuggets': ['lakers', 'timberwolves'],
  'pistons': ['bulls', 'cavaliers'],
  'warriors': ['lakers', 'kings', 'cavaliers'],
  'rockets': ['mavericks', 'spurs'],
  'pacers': ['knicks', 'bucks'],
  'clippers': ['lakers', 'warriors'],
  'lakers': ['celtics', 'warriors', 'clippers', 'nuggets'],
  'grizzlies': ['warriors', 'lakers'],
  'heat': ['celtics', 'knicks', 'magic'],
  'bucks': ['celtics', 'bulls', 'pacers'],
  'timberwolves': ['nuggets', 'thunder'],
  'pelicans': ['spurs', 'grizzlies'],
  'knicks': ['nets', 'celtics', 'heat', 'pacers'],
  'thunder': ['timberwolves', 'mavericks'],
  'magic': ['heat', 'hawks'],
  'sixers': ['celtics', 'knicks'],
  'suns': ['lakers', 'mavericks'],
  'blazers': ['lakers', 'kings'],
  'kings': ['warriors', 'lakers'],
  'spurs': ['mavericks', 'rockets'],
  'raptors': ['celtics', 'sixers'],
  'jazz': ['nuggets', 'rockets'],
  'wizards': ['hawks', 'sixers'],
  // Tennis - World Cup & Tour
  'spain-tennis': ['italy-tennis', 'usa-tennis', 'france-tennis'],
  'italy-tennis': ['spain-tennis', 'serbia-tennis', 'netherlands-tennis'],
  'usa-tennis': ['spain-tennis', 'australia-tennis', 'canada-tennis'],
  'serbia-tennis': ['italy-tennis', 'spain-tennis', 'uk-tennis'],
  'australia-tennis': ['usa-tennis', 'italy-tennis', 'uk-tennis'],
  'germany-tennis': ['france-tennis', 'netherlands-tennis'],
  'france-tennis': ['spain-tennis', 'germany-tennis', 'uk-tennis'],
  'uk-tennis': ['france-tennis', 'australia-tennis', 'serbia-tennis'],
  'canada-tennis': ['usa-tennis', 'australia-tennis'],
  'netherlands-tennis': ['italy-tennis', 'germany-tennis'],
  'czechia-tennis': ['poland-tennis', 'italy-tennis'],
  'poland-tennis': ['czechia-tennis', 'kazakhstan-tennis'],
  'argentina-tennis': ['spain-tennis', 'italy-tennis'],
  'kazakhstan-tennis': ['poland-tennis', 'australia-tennis'],
  'norway-tennis': ['spain-tennis', 'greece-tennis'],
  'greece-tennis': ['norway-tennis', 'italy-tennis'],
  'alcaraz': ['sinner', 'djokovic', 'zverev'],
  'sinner': ['alcaraz', 'djokovic', 'medvedev'],
  'zverev': ['alcaraz', 'sinner'],
  'djokovic': ['alcaraz', 'sinner'],
  'fritz': ['zverev', 'de-minaur'],
  'medvedev': ['sinner', 'alcaraz'],
  'ruud': ['alcaraz', 'rune'],
  'de-minaur': ['fritz', 'sinner'],
  'rublev': ['medvedev', 'zverev'],
  'rune': ['alcaraz', 'ruud'],
  'sabalenka': ['swiatek', 'gauff'],
  'swiatek': ['sabalenka', 'gauff', 'rybakina'],
  'gauff': ['swiatek', 'sabalenka'],
  'paolini': ['swiatek', 'gauff'],
  'zheng': ['sabalenka', 'gauff'],
  'rybakina': ['swiatek', 'sabalenka'],
  'pegula': ['sabalenka', 'gauff'],
  'navarro': ['paolini', 'gauff'],
  'keys': ['sabalenka', 'swiatek'],
  'andreeva': ['swiatek', 'gauff'],
  // Esports - World Cup & Clubs
  'korea-esports': ['china-esports', 'europe-esports', 'indonesia-esports'],
  'china-esports': ['korea-esports', 'europe-esports'],
  'europe-esports': ['na-esports', 'korea-esports'],
  'na-esports': ['europe-esports', 'brazil-esports', 'korea-esports'],
  'brazil-esports': ['na-esports', 'europe-esports'],
  'saudi-esports': ['europe-esports', 'korea-esports'],
  'denmark-esports': ['sweden-esports', 'france-esports'],
  'france-esports': ['denmark-esports', 'na-esports'],
  'sweden-esports': ['denmark-esports', 'korea-esports'],
  'japan-esports': ['korea-esports', 'philippines-esports'],
  'indonesia-esports': ['philippines-esports', 'korea-esports'],
  'philippines-esports': ['indonesia-esports', 'japan-esports'],
  't1': ['gen-g', 'hle', 'kt-rolster'],
  'gen-g': ['t1', 'hle'],
  'hle': ['t1', 'gen-g'],
  'dplus-kia': ['t1', 'kt-rolster'],
  'kt-rolster': ['t1', 'dplus-kia'],
  'fearx': ['drx', 'nongshim'],
  'nongshim': ['fearx', 'brion'],
  'drx': ['t1', 'fearx'],
  'brion': ['nongshim', 'dn-freecs'],
  'dn-freecs': ['brion', 'drx'],
  'navi': ['faze-clan', 'g2-esports', 'vitality'],
  'faze-clan': ['navi', 'g2-esports', 'team-liquid'],
  'g2-esports': ['fnatic', 'navi', 'vitality'],
  'team-spirit': ['navi', 'vitality'],
  'vitality': ['navi', 'g2-esports', 'team-spirit'],
  'mouz': ['faze-clan', 'g2-esports'],
  'falcons': ['g2-esports', 'vitality'],
  'astralis': ['navi', 'fnatic'],
  'team-liquid': ['faze-clan', 'fnatic'],
  'fnatic': ['g2-esports', 'astralis'],
  // Motorsport - FIA & Formula 1 (F1)
  'fia-uk': ['fia-italy', 'fia-netherlands', 'fia-germany'],
  'fia-italy': ['fia-uk', 'fia-germany', 'fia-monaco'],
  'fia-netherlands': ['fia-uk', 'fia-monaco', 'fia-france'],
  'fia-germany': ['fia-uk', 'fia-italy', 'fia-austria'],
  'fia-spain': ['fia-uk', 'fia-italy', 'fia-france'],
  'fia-france': ['fia-uk', 'fia-monaco', 'fia-spain'],
  'fia-monaco': ['fia-netherlands', 'fia-italy', 'fia-france'],
  'fia-australia': ['fia-uk', 'fia-usa'],
  'fia-brazil': ['fia-uk', 'fia-italy'],
  'fia-usa': ['fia-uk', 'fia-mexico'],
  'fia-mexico': ['fia-usa', 'fia-spain'],
  'fia-japan': ['fia-uk', 'fia-australia'],
  'fia-finland': ['fia-germany', 'fia-uk'],
  'fia-canada': ['fia-usa', 'fia-uk'],
  'fia-austria': ['fia-germany', 'fia-switzerland'],
  'fia-switzerland': ['fia-austria', 'fia-italy'],
  'f1-redbull': ['f1-ferrari', 'f1-mercedes', 'f1-mclaren'],
  'f1-ferrari': ['f1-redbull', 'f1-mercedes', 'f1-mclaren'],
  'f1-mercedes': ['f1-redbull', 'f1-ferrari', 'f1-mclaren'],
  'f1-mclaren': ['f1-ferrari', 'f1-redbull', 'f1-mercedes'],
  'f1-aston-martin': ['f1-mclaren', 'f1-alpine'],
  'f1-alpine': ['f1-aston-martin', 'f1-williams'],
  'f1-williams': ['f1-haas', 'f1-alpine'],
  'f1-racing-bulls': ['f1-haas', 'f1-williams'],
  'f1-haas': ['f1-williams', 'f1-racing-bulls'],
  'f1-audi': ['f1-mercedes', 'f1-haas'],
  'f1-cadillac': ['f1-haas', 'f1-williams'],
  // American Football - IFAF & NFL
  'ifaf-usa': ['ifaf-canada', 'ifaf-japan', 'ifaf-mexico'],
  'ifaf-canada': ['ifaf-usa', 'ifaf-mexico'],
  'ifaf-japan': ['ifaf-usa', 'ifaf-germany', 'ifaf-korea'],
  'ifaf-mexico': ['ifaf-usa', 'ifaf-canada'],
  'ifaf-germany': ['ifaf-austria', 'ifaf-france', 'ifaf-usa'],
  'ifaf-austria': ['ifaf-germany', 'ifaf-france'],
  'ifaf-france': ['ifaf-germany', 'ifaf-uk', 'ifaf-austria'],
  'ifaf-uk': ['ifaf-france', 'ifaf-sweden'],
  'ifaf-australia': ['ifaf-japan', 'ifaf-canada'],
  'ifaf-finland': ['ifaf-sweden', 'ifaf-austria'],
  'ifaf-sweden': ['ifaf-finland', 'ifaf-uk'],
  'ifaf-korea': ['ifaf-japan', 'ifaf-australia'],
  'nfl-cardinals': ['nfl-49ers', 'nfl-rams', 'nfl-seahawks'],
  'nfl-falcons': ['nfl-saints', 'nfl-panthers', 'nfl-buccaneers'],
  'nfl-ravens': ['nfl-steelers', 'nfl-bengals', 'nfl-browns'],
  'nfl-bills': ['nfl-chiefs', 'nfl-dolphins', 'nfl-patriots'],
  'nfl-panthers': ['nfl-falcons', 'nfl-saints'],
  'nfl-bears': ['nfl-packers', 'nfl-vikings', 'nfl-lions'],
  'nfl-bengals': ['nfl-ravens', 'nfl-steelers', 'nfl-chiefs'],
  'nfl-browns': ['nfl-steelers', 'nfl-ravens', 'nfl-bengals'],
  'nfl-cowboys': ['nfl-eagles', 'nfl-giants', 'nfl-commanders', 'nfl-49ers'],
  'nfl-broncos': ['nfl-chiefs', 'nfl-raiders', 'nfl-chargers'],
  'nfl-lions': ['nfl-packers', 'nfl-bears', 'nfl-vikings'],
  'nfl-packers': ['nfl-bears', 'nfl-vikings', 'nfl-lions'],
  'nfl-texans': ['nfl-colts', 'nfl-titans', 'nfl-jaguars'],
  'nfl-colts': ['nfl-texans', 'nfl-titans', 'nfl-patriots'],
  'nfl-jaguars': ['nfl-titans', 'nfl-texans'],
  'nfl-chiefs': ['nfl-bills', 'nfl-raiders', 'nfl-broncos', 'nfl-bengals'],
  'nfl-raiders': ['nfl-chiefs', 'nfl-broncos', 'nfl-chargers'],
  'nfl-chargers': ['nfl-chiefs', 'nfl-raiders', 'nfl-broncos'],
  'nfl-rams': ['nfl-49ers', 'nfl-seahawks', 'nfl-cardinals'],
  'nfl-dolphins': ['nfl-bills', 'nfl-patriots', 'nfl-jets'],
  'nfl-vikings': ['nfl-packers', 'nfl-bears', 'nfl-lions'],
  'nfl-patriots': ['nfl-jets', 'nfl-bills', 'nfl-dolphins'],
  'nfl-saints': ['nfl-falcons', 'nfl-buccaneers', 'nfl-panthers'],
  'nfl-giants': ['nfl-cowboys', 'nfl-eagles', 'nfl-jets'],
  'nfl-jets': ['nfl-patriots', 'nfl-bills', 'nfl-giants'],
  'nfl-eagles': ['nfl-cowboys', 'nfl-giants', 'nfl-commanders'],
  'nfl-steelers': ['nfl-ravens', 'nfl-browns', 'nfl-bengals'],
  'nfl-49ers': ['nfl-seahawks', 'nfl-rams', 'nfl-cowboys'],
  'nfl-seahawks': ['nfl-49ers', 'nfl-rams', 'nfl-cardinals'],
  'nfl-buccaneers': ['nfl-saints', 'nfl-falcons'],
  'nfl-titans': ['nfl-jaguars', 'nfl-colts', 'nfl-texans'],
  'nfl-commanders': ['nfl-cowboys', 'nfl-eagles', 'nfl-giants'],
  // Baseball - WBC & MLB
  'wbc-japan': ['wbc-usa', 'wbc-korea', 'wbc-taipei'],
  'wbc-usa': ['wbc-japan', 'wbc-dr', 'wbc-mexico'],
  'wbc-dr': ['wbc-usa', 'wbc-puerto-rico', 'wbc-venezuela'],
  'wbc-puerto-rico': ['wbc-dr', 'wbc-usa', 'wbc-cuba'],
  'wbc-mexico': ['wbc-usa', 'wbc-japan', 'wbc-canada'],
  'wbc-korea': ['wbc-japan', 'wbc-taipei', 'wbc-usa'],
  'wbc-venezuela': ['wbc-dr', 'wbc-puerto-rico', 'wbc-usa'],
  'wbc-cuba': ['wbc-puerto-rico', 'wbc-usa', 'wbc-japan'],
  'wbc-taipei': ['wbc-japan', 'wbc-korea', 'wbc-china'],
  'wbc-netherlands': ['wbc-italy', 'wbc-cuba'],
  'wbc-italy': ['wbc-netherlands', 'wbc-usa'],
  'wbc-australia': ['wbc-japan', 'wbc-korea'],
  'wbc-canada': ['wbc-usa', 'wbc-mexico'],
  'wbc-uk': ['wbc-usa', 'wbc-canada'],
  'wbc-colombia': ['wbc-venezuela', 'wbc-mexico'],
  'wbc-panama': ['wbc-colombia', 'wbc-nicaragua'],
  'wbc-israel': ['wbc-dr', 'wbc-venezuela'],
  'wbc-czechia': ['wbc-uk', 'wbc-japan'],
  'wbc-nicaragua': ['wbc-panama', 'wbc-dr'],
  'wbc-china': ['wbc-taipei', 'wbc-japan'],
  'mlb-diamondbacks': ['mlb-dodgers', 'mlb-padres'],
  'mlb-athletics': ['mlb-giants', 'mlb-astros'],
  'mlb-braves': ['mlb-mets', 'mlb-phillies'],
  'mlb-orioles': ['mlb-yankees', 'mlb-red-sox'],
  'mlb-red-sox': ['mlb-yankees', 'mlb-rays'],
  'mlb-cubs': ['mlb-cardinals', 'mlb-white-sox', 'mlb-brewers'],
  'mlb-white-sox': ['mlb-cubs', 'mlb-twins'],
  'mlb-reds': ['mlb-cardinals', 'mlb-guardians'],
  'mlb-guardians': ['mlb-tigers', 'mlb-twins'],
  'mlb-rockies': ['mlb-dodgers', 'mlb-giants'],
  'mlb-tigers': ['mlb-guardians', 'mlb-white-sox'],
  'mlb-astros': ['mlb-rangers', 'mlb-yankees', 'mlb-dodgers'],
  'mlb-royals': ['mlb-cardinals', 'mlb-white-sox'],
  'mlb-angels': ['mlb-dodgers', 'mlb-astros'],
  'mlb-dodgers': ['mlb-giants', 'mlb-padres', 'mlb-yankees'],
  'mlb-marlins': ['mlb-braves', 'mlb-mets'],
  'mlb-brewers': ['mlb-cubs', 'mlb-cardinals'],
  'mlb-twins': ['mlb-white-sox', 'mlb-guardians'],
  'mlb-mets': ['mlb-yankees', 'mlb-braves', 'mlb-phillies'],
  'mlb-yankees': ['mlb-red-sox', 'mlb-mets', 'mlb-dodgers', 'mlb-astros'],
  'mlb-phillies': ['mlb-braves', 'mlb-mets', 'mlb-nationals'],
  'mlb-pirates': ['mlb-cardinals', 'mlb-reds'],
  'mlb-padres': ['mlb-dodgers', 'mlb-giants'],
  'mlb-giants': ['mlb-dodgers', 'mlb-padres', 'mlb-athletics'],
  'mlb-mariners': ['mlb-astros', 'mlb-rangers'],
  'mlb-cardinals': ['mlb-cubs', 'mlb-brewers', 'mlb-reds'],
  'mlb-rays': ['mlb-red-sox', 'mlb-yankees'],
  'mlb-rangers': ['mlb-astros', 'mlb-mariners'],
  'mlb-blue-jays': ['mlb-yankees', 'mlb-red-sox'],
  'mlb-nationals': ['mlb-phillies', 'mlb-braves'],
  // Kabaddi - World Cup & Pro Kabaddi League (PKL)
  'kab-india': ['kab-iran', 'kab-pakistan', 'kab-korea'],
  'kab-iran': ['kab-india', 'kab-korea', 'kab-pakistan'],
  'kab-pakistan': ['kab-india', 'kab-iran'],
  'kab-korea': ['kab-india', 'kab-iran', 'kab-japan'],
  'kab-japan': ['kab-korea', 'kab-thailand'],
  'kab-bangladesh': ['kab-india', 'kab-pakistan'],
  'kab-thailand': ['kab-japan', 'kab-iran'],
  'kab-kenya': ['kab-england', 'kab-iran'],
  'kab-england': ['kab-kenya', 'kab-australia'],
  'kab-argentina': ['kab-england', 'kab-australia'],
  'kab-australia': ['kab-england', 'kab-argentina'],
  'kab-poland': ['kab-england', 'kab-kenya'],
  'pkl-bengal': ['pkl-patna', 'pkl-up'],
  'pkl-bengaluru': ['pkl-patna', 'pkl-tamil', 'pkl-telugu'],
  'pkl-dabang': ['pkl-haryana', 'pkl-jaipur'],
  'pkl-gujarat': ['pkl-jaipur', 'pkl-mum'],
  'pkl-haryana': ['pkl-dabang', 'pkl-pune'],
  'pkl-jaipur': ['pkl-mum', 'pkl-dabang'],
  'pkl-patna': ['pkl-bengaluru', 'pkl-bengal', 'pkl-up'],
  'pkl-pune': ['pkl-mum', 'pkl-haryana'],
  'pkl-tamil': ['pkl-bengaluru', 'pkl-telugu'],
  'pkl-telugu': ['pkl-tamil', 'pkl-bengaluru'],
  'pkl-mum': ['pkl-pune', 'pkl-jaipur'],
  'pkl-up': ['pkl-patna', 'pkl-bengal'],
  // Ice Hockey - IIHF & National Hockey League (NHL)
  'iihf-canada': ['iihf-usa', 'iihf-sweden', 'iihf-finland'],
  'iihf-usa': ['iihf-canada', 'iihf-sweden', 'iihf-finland'],
  'iihf-sweden': ['iihf-finland', 'iihf-canada'],
  'iihf-finland': ['iihf-sweden', 'iihf-canada'],
  'iihf-czechia': ['iihf-slovakia', 'iihf-switzerland', 'iihf-canada'],
  'iihf-switzerland': ['iihf-czechia', 'iihf-germany', 'iihf-usa'],
  'iihf-germany': ['iihf-switzerland', 'iihf-austria', 'iihf-latvia'],
  'iihf-slovakia': ['iihf-czechia', 'iihf-latvia'],
  'iihf-latvia': ['iihf-germany', 'iihf-slovakia'],
  'iihf-denmark': ['iihf-norway', 'iihf-sweden'],
  'iihf-norway': ['iihf-denmark', 'iihf-sweden'],
  'iihf-austria': ['iihf-germany', 'iihf-switzerland'],
  'iihf-france': ['iihf-uk', 'iihf-slovenia'],
  'iihf-kazakhstan': ['iihf-latvia', 'iihf-slovakia'],
  'iihf-uk': ['iihf-france', 'iihf-denmark'],
  'iihf-slovenia': ['iihf-austria', 'iihf-france'],
  'nhl-ducks': ['nhl-kings', 'nhl-sharks'],
  'nhl-bruins': ['nhl-canadiens', 'nhl-maple-leafs', 'nhl-rangers'],
  'nhl-sabres': ['nhl-maple-leafs', 'nhl-bruins'],
  'nhl-flames': ['nhl-oilers', 'nhl-canucks'],
  'nhl-hurricanes': ['nhl-capitals', 'nhl-rangers'],
  'nhl-blackhawks': ['nhl-blues', 'nhl-red-wings'],
  'nhl-avalanche': ['nhl-stars', 'nhl-red-wings', 'nhl-wild'],
  'nhl-blue-jackets': ['nhl-penguins', 'nhl-red-wings'],
  'nhl-stars': ['nhl-avalanche', 'nhl-blues'],
  'nhl-red-wings': ['nhl-blackhawks', 'nhl-maple-leafs', 'nhl-avalanche'],
  'nhl-oilers': ['nhl-flames', 'nhl-panthers', 'nhl-canucks'],
  'nhl-panthers': ['nhl-lightning', 'nhl-oilers', 'nhl-bruins'],
  'nhl-kings': ['nhl-ducks', 'nhl-sharks', 'nhl-oilers'],
  'nhl-wild': ['nhl-avalanche', 'nhl-jets'],
  'nhl-canadiens': ['nhl-bruins', 'nhl-maple-leafs', 'nhl-senators'],
  'nhl-predators': ['nhl-stars', 'nhl-blackhawks'],
  'nhl-devils': ['nhl-rangers', 'nhl-flyers', 'nhl-islanders'],
  'nhl-islanders': ['nhl-rangers', 'nhl-devils'],
  'nhl-rangers': ['nhl-islanders', 'nhl-devils', 'nhl-bruins'],
  'nhl-senators': ['nhl-maple-leafs', 'nhl-canadiens'],
  'nhl-flyers': ['nhl-penguins', 'nhl-rangers', 'nhl-devils'],
  'nhl-penguins': ['nhl-flyers', 'nhl-capitals'],
  'nhl-sharks': ['nhl-kings', 'nhl-ducks', 'nhl-golden-knights'],
  'nhl-kraken': ['nhl-canucks', 'nhl-golden-knights'],
  'nhl-blues': ['nhl-blackhawks', 'nhl-stars'],
  'nhl-lightning': ['nhl-panthers', 'nhl-maple-leafs'],
  'nhl-maple-leafs': ['nhl-canadiens', 'nhl-bruins', 'nhl-senators'],
  'nhl-utah': ['nhl-avalanche', 'nhl-golden-knights'],
  'nhl-canucks': ['nhl-oilers', 'nhl-flames', 'nhl-kraken'],
  'nhl-golden-knights': ['nhl-sharks', 'nhl-kings', 'nhl-avalanche'],
  'nhl-capitals': ['nhl-penguins', 'nhl-hurricanes'],
  'nhl-jets': ['nhl-wild', 'nhl-oilers'],
};

type OpponentMode = 'rival' | 'other' | 'random';

interface ClientProfile {
  peerId: string;
  userId: string;
  displayName: string;
  sportId: string;
  teamId: string;
  countryCode: string;
  opponentMode: OpponentMode;
  countryFilter: string; // 'WORLDWIDE' or ISO code
  blockedIds: Set<string>;
}

interface ConnectedClient {
  ws: WebSocket;
  peerId: string;
  status: 'idle' | 'searching' | 'in_call';
  profile: ClientProfile | null;
  roomId: string | null;
  lastMatchedPeerId: string | null;
  joinedQueueAt: number | null;
}

interface ActiveRoom {
  roomId: string;
  peerA: string;
  peerB: string;
  matchType: OpponentMode;
  createdAt: number;
}

const clients = new Map<string, ConnectedClient>();
const rooms = new Map<string, ActiveRoom>();
const queueOrder: string[] = [];

function sanitizeString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function areRivals(teamA: string, teamB: string): boolean {
  if (teamA === teamB) return false;
  const listA = RIVALRIES[teamA] || [];
  const listB = RIVALRIES[teamB] || [];
  return listA.includes(teamB) || listB.includes(teamA);
}

function getLiveStats() {
  const bySport: Record<string, number> = {
    football: 0,
    cricket: 0,
    basketball: 0,
    motorsport: 0,
    american_football: 0,
    baseball: 0,
    kabaddi: 0,
    ice_hockey: 0,
    tennis: 0,
    esports: 0,
  };
  let searching = 0;
  let inCall = 0;

  const onlinePeers: Array<{
    peerId: string;
    displayName: string;
    sportId: string;
    teamId: string;
    countryCode: string;
    status: 'idle' | 'searching' | 'in_call';
  }> = [];

  for (const client of clients.values()) {
    if (client.status === 'searching') searching += 1;
    if (client.status === 'in_call') inCall += 1;
    const sport = client.profile?.sportId;
    if (sport && sport in bySport) {
      bySport[sport] += 1;
    }
    if (client.profile && onlinePeers.length < 24) {
      onlinePeers.push({
        peerId: client.peerId,
        displayName: client.profile.displayName,
        sportId: client.profile.sportId,
        teamId: client.profile.teamId,
        countryCode: client.profile.countryCode,
        status: client.status,
      });
    }
  }

  return {
    type: 'presence:stats',
    onlineCount: clients.size,
    searchingCount: searching,
    inCallCount: inCall,
    activeRooms: rooms.size,
    bySport,
    onlinePeers,
  };
}

function broadcastStats(): void {
  const stats = getLiveStats();
  const encoded = JSON.stringify(stats);
  for (const client of clients.values()) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(encoded);
    }
  }
}

function removeFromQueue(peerId: string): void {
  const idx = queueOrder.indexOf(peerId);
  if (idx !== -1) {
    queueOrder.splice(idx, 1);
  }
}

function isCompatible(a: ConnectedClient, b: ConnectedClient): { compatible: boolean; matchType: OpponentMode } {
  if (!a.profile || !b.profile) return { compatible: false, matchType: 'random' };
  if (a.peerId === b.peerId) return { compatible: false, matchType: 'random' };

  // Respect user blocklists in both directions
  if (
    a.profile.blockedIds.has(b.profile.userId) ||
    a.profile.blockedIds.has(b.peerId) ||
    b.profile.blockedIds.has(a.profile.userId) ||
    b.profile.blockedIds.has(a.peerId)
  ) {
    return { compatible: false, matchType: 'random' };
  }

  // Respect country filters in both directions
  const aFilter = a.profile.countryFilter;
  const bFilter = b.profile.countryFilter;
  if (aFilter !== 'WORLDWIDE' && b.profile.countryCode !== aFilter) {
    return { compatible: false, matchType: 'random' };
  }
  if (bFilter !== 'WORLDWIDE' && a.profile.countryCode !== bFilter) {
    return { compatible: false, matchType: 'random' };
  }

  const sameSport = a.profile.sportId === b.profile.sportId;
  const differentTeam = a.profile.teamId !== b.profile.teamId;
  const directRivals = sameSport && areRivals(a.profile.teamId, b.profile.teamId);

  const satisfiesMode = (mode: OpponentMode): boolean => {
    if (mode === 'rival') return directRivals;
    if (mode === 'other') return sameSport && differentTeam;
    return true; // 'random' matches any sports fan
  };

  if (!satisfiesMode(a.profile.opponentMode) || !satisfiesMode(b.profile.opponentMode)) {
    return { compatible: false, matchType: 'random' };
  }

  const effectiveType: OpponentMode = directRivals
    ? 'rival'
    : sameSport && differentTeam
      ? 'other'
      : 'random';

  return { compatible: true, matchType: effectiveType };
}

function tryMatchmaking(): void {
  let matched = true;
  while (matched) {
    matched = false;
    for (let i = 0; i < queueOrder.length; i++) {
      const idA = queueOrder[i];
      const clientA = clients.get(idA);
      if (!clientA || clientA.status !== 'searching' || !clientA.profile) {
        queueOrder.splice(i, 1);
        i--;
        continue;
      }

      // First pass: prefer someone we did not just skip; second pass: allow rematch if only 2 people online
      let bestIndex = -1;
      let bestType: OpponentMode = 'random';

      for (const allowImmediateRematch of [false, true]) {
        for (let j = i + 1; j < queueOrder.length; j++) {
          const idB = queueOrder[j];
          const clientB = clients.get(idB);
          if (!clientB || clientB.status !== 'searching' || !clientB.profile) continue;
          if (!allowImmediateRematch && (clientA.lastMatchedPeerId === idB || clientB.lastMatchedPeerId === idA)) {
            continue;
          }
          const check = isCompatible(clientA, clientB);
          if (check.compatible) {
            bestIndex = j;
            bestType = check.matchType;
            break;
          }
        }
        if (bestIndex !== -1) break;
      }

      if (bestIndex !== -1) {
        const idB = queueOrder[bestIndex];
        const clientB = clients.get(idB)!;

        // Remove both from queue (higher index first)
        queueOrder.splice(bestIndex, 1);
        queueOrder.splice(i, 1);

        const roomId = `fz-${crypto.randomBytes(6).toString('hex')}`;
        const room: ActiveRoom = {
          roomId,
          peerA: idA,
          peerB: idB,
          matchType: bestType,
          createdAt: Date.now(),
        };
        rooms.set(roomId, room);

        clientA.status = 'in_call';
        clientA.roomId = roomId;
        clientA.lastMatchedPeerId = idB;
        clientA.joinedQueueAt = null;

        clientB.status = 'in_call';
        clientB.roomId = roomId;
        clientB.lastMatchedPeerId = idA;
        clientB.joinedQueueAt = null;

        const profileA = clientA.profile!;
        const profileB = clientB.profile!;

        sendJson(clientA.ws, {
          type: 'match:found',
          roomId,
          initiator: true,
          matchType: bestType,
          peer: {
            peerId: profileB.peerId,
            userId: profileB.userId,
            displayName: profileB.displayName,
            sportId: profileB.sportId,
            teamId: profileB.teamId,
            countryCode: profileB.countryCode,
          },
        });

        sendJson(clientB.ws, {
          type: 'match:found',
          roomId,
          initiator: false,
          matchType: bestType,
          peer: {
            peerId: profileA.peerId,
            userId: profileA.userId,
            displayName: profileA.displayName,
            sportId: profileA.sportId,
            teamId: profileA.teamId,
            countryCode: profileA.countryCode,
          },
        });

        matched = true;
        broadcastStats();
        break;
      }
    }
  }
}

function leaveCurrentRoom(client: ConnectedClient, reason: 'ended' | 'skipped' | 'disconnected' | 'reported'): void {
  if (!client.roomId) return;
  const room = rooms.get(client.roomId);
  const previousRoomId = client.roomId;
  client.roomId = null;

  if (!room) return;
  rooms.delete(previousRoomId);

  const otherPeerId = room.peerA === client.peerId ? room.peerB : room.peerA;
  const otherClient = clients.get(otherPeerId);
  if (otherClient && otherClient.roomId === previousRoomId) {
    otherClient.roomId = null;
    otherClient.status = 'idle';
    sendJson(otherClient.ws, {
      type: 'call:peer_left',
      roomId: previousRoomId,
      reason,
    });
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, stats: getLiveStats() });
  });

  app.get('/api/ice-config', (_req, res) => {
    const iceServers: Array<{
      urls: string | string[];
      username?: string;
      credential?: string;
    }> = [
      {
        urls: [
          'stun:stun.l.google.com:19302',
          'stun:stun1.l.google.com:19302',
          'stun:stun2.l.google.com:19302',
          'stun:stun3.l.google.com:19302',
          'stun:stun4.l.google.com:19302',
          'stun:stun.cloudflare.com:3478',
        ],
      },
    ];

    const rawTurnUrls = process.env.TURN_URLS?.trim();
    if (rawTurnUrls) {
      const urls = rawTurnUrls
        .split(',')
        .map((u) => u.trim())
        .filter(Boolean);
      if (urls.length > 0) {
        const turnEntry: { urls: string[]; username?: string; credential?: string } = { urls };
        if (process.env.TURN_USERNAME?.trim()) {
          turnEntry.username = process.env.TURN_USERNAME.trim();
        }
        if (process.env.TURN_CREDENTIAL?.trim()) {
          turnEntry.credential = process.env.TURN_CREDENTIAL.trim();
        }
        iceServers.push(turnEntry);
      }
    }

    res.json({ iceServers });
  });

  type LiveMatchSide = {
    name: string;
    shortName: string;
    score: string;
    color: string;
  };

  type LiveMatchFixture = {
    id: string;
    sportId: string;
    leagueName: string;
    seasonDisplay: string;
    name: string;
    shortName: string;
    date: string;
    state: 'pre' | 'in' | 'post';
    detail: string;
    venue: string;
    home: LiveMatchSide;
    away: LiveMatchSide;
  };

  type OngoingLeagueSummary = {
    leagueName: string;
    sportId: string;
    seasonDisplay: string;
    liveCount: number;
    todayCount: number;
    upcomingCount: number;
  };

  let matchesCache: {
    fetchedAt: number;
    payload: {
      updatedAt: number;
      ongoingLeagues: OngoingLeagueSummary[];
      matches: LiveMatchFixture[];
    };
  } | null = null;

  const formatUtcYmd = (date: Date): string => {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    return `${y}${m}${d}`;
  };

  app.get('/api/matches', async (req, res) => {
    const forceRefresh = req.query.refresh === '1';
    const nowMs = Date.now();

    if (!forceRefresh && matchesCache && nowMs - matchesCache.fetchedAt < 180_000) {
      res.json(matchesCache.payload);
      return;
    }

    const todayDate = new Date(nowMs);
    const tomorrowYmd = formatUtcYmd(new Date(nowMs + 86_400_000));
    const dayAfterYmd = formatUtcYmd(new Date(nowMs + 2 * 86_400_000));

    const feeds: Array<{
      sportId: string;
      leagueName: string;
      url: string;
    }> = [
      {
        sportId: 'football',
        leagueName: 'Indian Super League (ISL)',
        url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ind.1/scoreboard',
      },
      {
        sportId: 'football',
        leagueName: 'Indian Super League (ISL)',
        url: `https://site.api.espn.com/apis/site/v2/sports/soccer/ind.1/scoreboard?dates=${tomorrowYmd}`,
      },
      {
        sportId: 'cricket',
        leagueName: 'Big Bash League (BBL)',
        url: 'https://site.api.espn.com/apis/site/v2/sports/cricket/8044/scoreboard',
      },
      {
        sportId: 'cricket',
        leagueName: 'Big Bash League (BBL)',
        url: `https://site.api.espn.com/apis/site/v2/sports/cricket/8044/scoreboard?dates=${tomorrowYmd}`,
      },
      {
        sportId: 'cricket',
        leagueName: 'Big Bash League (BBL)',
        url: `https://site.api.espn.com/apis/site/v2/sports/cricket/8044/scoreboard?dates=${dayAfterYmd}`,
      },
      {
        sportId: 'basketball',
        leagueName: 'National Basketball Association (NBA)',
        url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard',
      },
      {
        sportId: 'basketball',
        leagueName: 'National Basketball Association (NBA)',
        url: `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${tomorrowYmd}`,
      },
      {
        sportId: 'ice_hockey',
        leagueName: 'National Hockey League (NHL)',
        url: 'https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard',
      },
      {
        sportId: 'ice_hockey',
        leagueName: 'National Hockey League (NHL)',
        url: `https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard?dates=${tomorrowYmd}`,
      },
      {
        sportId: 'american_football',
        leagueName: 'National Football League (NFL)',
        url: 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard',
      },
      {
        sportId: 'football',
        leagueName: 'English Premier League (EPL)',
        url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard',
      },
      {
        sportId: 'football',
        leagueName: 'La Liga',
        url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/scoreboard',
      },
      {
        sportId: 'football',
        leagueName: 'Bundesliga',
        url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ger.1/scoreboard',
      },
      {
        sportId: 'football',
        leagueName: 'Serie A',
        url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/scoreboard',
      },
      {
        sportId: 'football',
        leagueName: 'Ligue 1',
        url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard',
      },
      {
        sportId: 'football',
        leagueName: 'UEFA Champions League (UCL)',
        url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard',
      },
      {
        sportId: 'football',
        leagueName: 'Major League Soccer (MLS)',
        url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/usa.1/scoreboard',
      },
    ];

    const results = await Promise.allSettled(
      feeds.map(async (feed) => {
        const resp = await fetch(feed.url, {
          signal: AbortSignal.timeout(4500),
          headers: { Accept: 'application/json' },
        });
        if (!resp.ok) return null;
        const json = (await resp.json()) as {
          leagues?: Array<{ season?: { displayName?: string } }>;
          events?: Array<Record<string, unknown>>;
        };
        return { feed, json };
      })
    );

    const byEventId = new Map<string, LiveMatchFixture>();
    const cutoffPastMs = nowMs - 20 * 3_600_000;
    const todayUtcYmd = formatUtcYmd(todayDate);

    for (const outcome of results) {
      if (outcome.status !== 'fulfilled' || !outcome.value) continue;
      const { feed, json } = outcome.value;
      const seasonDisplay =
        typeof json.leagues?.[0]?.season?.displayName === 'string'
          ? json.leagues[0].season.displayName
          : feed.leagueName;

      const events = Array.isArray(json.events) ? json.events : [];
      for (const ev of events) {
        const evId = typeof ev.id === 'string' ? ev.id : '';
        const dateStr = typeof ev.date === 'string' ? ev.date : '';
        const eventMs = Date.parse(dateStr);
        if (!evId || Number.isNaN(eventMs)) continue;

        const statusObj = ev.status as
          | { type?: { state?: string; shortDetail?: string } }
          | undefined;
        const rawState = statusObj?.type?.state;
        const state: 'pre' | 'in' | 'post' =
          rawState === 'in' || rawState === 'post' ? rawState : 'pre';

        // Keep live matches, today's completed/scheduled matches, and upcoming fixtures
        const eventUtcYmd = formatUtcYmd(new Date(eventMs));
        if (state === 'post' && eventMs < cutoffPastMs && eventUtcYmd !== todayUtcYmd) {
          continue;
        }
        if (state === 'pre' && eventMs < cutoffPastMs) {
          continue;
        }

        const comp = Array.isArray(ev.competitions)
          ? (ev.competitions[0] as {
              venue?: { fullName?: string };
              competitors?: Array<{
                homeAway?: string;
                score?: string;
                team?: {
                  displayName?: string;
                  name?: string;
                  abbreviation?: string;
                  color?: string;
                };
              }>;
            })
          : undefined;

        const competitors = Array.isArray(comp?.competitors) ? comp.competitors : [];
        const homeRaw = competitors.find((c) => c.homeAway === 'home') || competitors[0];
        const awayRaw = competitors.find((c) => c.homeAway === 'away') || competitors[1];
        if (!homeRaw || !awayRaw) continue;

        const normalizeColor = (raw?: string, fallback = '#22C55E') => {
          if (!raw) return fallback;
          const clean = raw.startsWith('#') ? raw : `#${raw}`;
          return /^#[0-9A-Fa-f]{6}$/.test(clean) ? clean : fallback;
        };

        const fixture: LiveMatchFixture = {
          id: `${feed.leagueName}-${evId}`,
          sportId: feed.sportId,
          leagueName: feed.leagueName,
          seasonDisplay,
          name: typeof ev.name === 'string' ? ev.name : `${awayRaw.team?.displayName} vs ${homeRaw.team?.displayName}`,
          shortName: typeof ev.shortName === 'string' ? ev.shortName : '',
          date: dateStr,
          state,
          detail:
            typeof statusObj?.type?.shortDetail === 'string'
              ? statusObj.type.shortDetail
              : '',
          venue:
            typeof comp?.venue?.fullName === 'string' ? comp.venue.fullName : '',
          home: {
            name: homeRaw.team?.displayName || homeRaw.team?.name || 'Home',
            shortName: homeRaw.team?.abbreviation || 'HOME',
            score: typeof homeRaw.score === 'string' ? homeRaw.score : '',
            color: normalizeColor(homeRaw.team?.color, '#22C55E'),
          },
          away: {
            name: awayRaw.team?.displayName || awayRaw.team?.name || 'Away',
            shortName: awayRaw.team?.abbreviation || 'AWAY',
            score: typeof awayRaw.score === 'string' ? awayRaw.score : '',
            color: normalizeColor(awayRaw.team?.color, '#F59E0B'),
          },
        };

        byEventId.set(fixture.id, fixture);
      }
    }

    const stateOrder: Record<'in' | 'pre' | 'post', number> = {
      in: 0,
      pre: 1,
      post: 2,
    };

    const matches = Array.from(byEventId.values()).sort((a, b) => {
      if (stateOrder[a.state] !== stateOrder[b.state]) {
        return stateOrder[a.state] - stateOrder[b.state];
      }
      return Date.parse(a.date) - Date.parse(b.date);
    });

    const leagueMap = new Map<string, OngoingLeagueSummary>();
    for (const m of matches) {
      const existing = leagueMap.get(m.leagueName) || {
        leagueName: m.leagueName,
        sportId: m.sportId,
        seasonDisplay: m.seasonDisplay,
        liveCount: 0,
        todayCount: 0,
        upcomingCount: 0,
      };
      const mYmd = formatUtcYmd(new Date(m.date));
      if (m.state === 'in') existing.liveCount += 1;
      if (m.state === 'in' || mYmd === todayUtcYmd) {
        existing.todayCount += 1;
      } else if (m.state === 'pre') {
        existing.upcomingCount += 1;
      }
      leagueMap.set(m.leagueName, existing);
    }

    const ongoingLeagues = Array.from(leagueMap.values()).sort((a, b) => {
      if (b.liveCount !== a.liveCount) return b.liveCount - a.liveCount;
      if (b.todayCount !== a.todayCount) return b.todayCount - a.todayCount;
      return b.upcomingCount - a.upcomingCount;
    });

    const payload = {
      updatedAt: nowMs,
      ongoingLeagues,
      matches,
    };

    matchesCache = { fetchedAt: nowMs, payload };
    res.json(payload);
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const peerId = `peer-${crypto.randomBytes(5).toString('hex')}`;
    const client: ConnectedClient = {
      ws,
      peerId,
      status: 'idle',
      profile: null,
      roomId: null,
      lastMatchedPeerId: null,
      joinedQueueAt: null,
    };
    clients.set(peerId, client);

    sendJson(ws, {
      type: 'session:ready',
      peerId,
      stats: getLiveStats(),
    });
    broadcastStats();

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      const type = typeof msg.type === 'string' ? msg.type : '';

      switch (type) {
        case 'presence:update': {
          const sportId = sanitizeString(msg.sportId, 24);
          const teamId = sanitizeString(msg.teamId, 48);
          if (client.profile) {
            if (sportId) client.profile.sportId = sportId;
            if (teamId) client.profile.teamId = teamId;
          } else if (sportId) {
            client.profile = {
              peerId,
              userId: sanitizeString(msg.userId, 128) || peerId,
              displayName: sanitizeString(msg.displayName, 40) || 'Sports Fan',
              sportId,
              teamId: teamId || 'real-madrid',
              countryCode: sanitizeString(msg.countryCode, 3) || 'US',
              opponentMode: 'rival',
              countryFilter: 'WORLDWIDE',
              blockedIds: new Set<string>(),
            };
          }
          broadcastStats();
          break;
        }

        case 'queue:join': {
          // Leave any prior room first
          if (client.roomId) {
            leaveCurrentRoom(client, 'skipped');
          }
          removeFromQueue(peerId);

          const rawMode = sanitizeString(msg.opponentMode, 16);
          const opponentMode: OpponentMode =
            rawMode === 'rival' || rawMode === 'other' || rawMode === 'random'
              ? rawMode
              : 'rival';

          const rawBlocked = Array.isArray(msg.blockedIds) ? msg.blockedIds : [];
          const blockedSet = new Set<string>();
          for (const item of rawBlocked.slice(0, 100)) {
            if (typeof item === 'string' && item.trim()) {
              blockedSet.add(item.trim().slice(0, 128));
            }
          }

          client.profile = {
            peerId,
            userId: sanitizeString(msg.userId, 128) || peerId,
            displayName: sanitizeString(msg.displayName, 40) || 'Sports Fan',
            sportId: sanitizeString(msg.sportId, 24) || 'football',
            teamId: sanitizeString(msg.teamId, 48) || 'real-madrid',
            countryCode: sanitizeString(msg.countryCode, 3).toUpperCase() || 'US',
            opponentMode,
            countryFilter: sanitizeString(msg.countryFilter, 9).toUpperCase() || 'WORLDWIDE',
            blockedIds: blockedSet,
          };

          client.status = 'searching';
          client.joinedQueueAt = Date.now();
          queueOrder.push(peerId);

          sendJson(ws, {
            type: 'queue:searching',
            queueSize: queueOrder.length,
          });
          broadcastStats();
          tryMatchmaking();
          break;
        }

        case 'queue:leave': {
          removeFromQueue(peerId);
          if (client.status === 'searching') {
            client.status = 'idle';
            client.joinedQueueAt = null;
          }
          broadcastStats();
          break;
        }

        case 'call:next': {
          leaveCurrentRoom(client, 'skipped');
          client.status = 'idle';
          broadcastStats();
          break;
        }

        case 'call:end': {
          removeFromQueue(peerId);
          leaveCurrentRoom(client, 'ended');
          client.status = 'idle';
          broadcastStats();
          break;
        }

        case 'call:report': {
          removeFromQueue(peerId);
          leaveCurrentRoom(client, 'reported');
          client.status = 'idle';
          broadcastStats();
          break;
        }

        case 'webrtc:offer':
        case 'webrtc:answer':
        case 'webrtc:ice-candidate':
        case 'call:media_state': {
          if (!client.roomId) return;
          if (typeof msg.roomId === 'string' && msg.roomId && msg.roomId !== client.roomId) {
            return;
          }
          const room = rooms.get(client.roomId);
          if (!room) return;
          const targetId = room.peerA === peerId ? room.peerB : room.peerA;
          const targetClient = clients.get(targetId);
          if (targetClient) {
            sendJson(targetClient.ws, {
              type,
              roomId: client.roomId,
              payload: msg.payload,
            });
          }
          break;
        }

        case 'chat:message': {
          if (!client.roomId) return;
          const room = rooms.get(client.roomId);
          if (!room) return;
          const text = sanitizeString(msg.text, 400);
          if (!text) return;

          const messagePayload = {
            type: 'chat:message',
            roomId: client.roomId,
            id: `msg-${crypto.randomBytes(4).toString('hex')}`,
            senderPeerId: peerId,
            senderName: client.profile?.displayName || 'Fan',
            senderTeamId: client.profile?.teamId || '',
            text,
            timestamp: Date.now(),
          };

          const targetId = room.peerA === peerId ? room.peerB : room.peerA;
          const targetClient = clients.get(targetId);
          sendJson(ws, messagePayload);
          if (targetClient) {
            sendJson(targetClient.ws, messagePayload);
          }
          break;
        }

        default:
          break;
      }
    });

    ws.on('close', () => {
      removeFromQueue(peerId);
      leaveCurrentRoom(client, 'disconnected');
      clients.delete(peerId);
      broadcastStats();
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`FanZone26 server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
