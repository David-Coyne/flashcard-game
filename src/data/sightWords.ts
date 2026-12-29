/** Exactly 1,000 unique, kid-appropriate sight words in Australian English. */
/** Ordered from easiest to hardest across 20 levels of 50 words. */
export const LEVEL_SIZE = 50;
export const LEVEL_COUNT = 20;
export const TOTAL_WORDS = 1000;

export const LEVEL_TITLES: readonly string[] = [
  'First words',
  'Home and play',
  'Everyday talk',
  'School day',
  'People and pets',
  'Around the house',
  'Out and about',
  'Stories and places',
  'Feelings and time',
  'Growing readers',
  'Curious minds',
  'Busy days',
  'Friends and weather',
  'Adventure words',
  'Nature trail',
  'Discovery',
  'Teamwork',
  'Big ideas',
  'Confident readers',
  'Word champions',
];

export const SIGHT_WORD_LEVELS: readonly (readonly string[])[] = [
  // Level 1
  [
    'a', 'and', 'away', 'big', 'blue', 'can', 'come', 'down', 'find', 'for',
    'funny', 'go', 'help', 'here', 'I', 'in', 'is', 'it', 'jump', 'little',
    'look', 'make', 'me', 'my', 'not', 'one', 'play', 'red', 'run', 'said',
    'see', 'the', 'three', 'to', 'two', 'up', 'we', 'where', 'yellow', 'you',
    'all', 'am', 'are', 'at', 'ate', 'be', 'mum', 'dad', 'but', 'came',
  ],
  // Level 2
  [
    'did', 'do', 'eat', 'four', 'get', 'good', 'have', 'he', 'into', 'like',
    'must', 'new', 'no', 'now', 'on', 'our', 'out', 'please', 'pretty', 'ran',
    'ride', 'saw', 'say', 'she', 'so', 'soon', 'that', 'there', 'they', 'this',
    'too', 'under', 'want', 'was', 'well', 'went', 'what', 'white', 'who', 'will',
    'with', 'yes', 'after', 'again', 'an', 'any', 'as', 'ask', 'by', 'could',
  ],
  // Level 3
  [
    'every', 'fly', 'from', 'give', 'giving', 'had', 'has', 'her', 'him', 'his',
    'how', 'just', 'know', 'let', 'live', 'may', 'of', 'old', 'once', 'open',
    'over', 'put', 'round', 'some', 'stop', 'take', 'thank', 'them', 'then', 'think',
    'walk', 'were', 'when', 'always', 'around', 'because', 'been', 'before', 'best', 'both',
    'buy', 'call', 'cold', 'does', 'don\'t', 'fast', 'first', 'five', 'found', 'gave',
  ],
  // Level 4
  [
    'goes', 'green', 'its', 'made', 'many', 'off', 'or', 'pull', 'read', 'right',
    'sing', 'sit', 'sleep', 'tell', 'their', 'these', 'those', 'upon', 'us', 'use',
    'very', 'wash', 'which', 'why', 'wish', 'work', 'would', 'write', 'your', 'about',
    'better', 'bring', 'carry', 'clean', 'cut', 'done', 'draw', 'drink', 'eight', 'fall',
    'far', 'full', 'got', 'grow', 'hold', 'hot', 'hurt', 'if', 'keep', 'kind',
  ],
  // Level 5
  [
    'laugh', 'light', 'long', 'much', 'myself', 'never', 'only', 'own', 'pick', 'seven',
    'shall', 'show', 'six', 'small', 'start', 'ten', 'today', 'together', 'try', 'warm',
    'apple', 'baby', 'back', 'ball', 'bear', 'bed', 'bell', 'bird', 'birthday', 'boat',
    'box', 'boy', 'bread', 'brother', 'cake', 'car', 'cat', 'chair', 'chicken', 'children',
    'coat', 'corn', 'cow', 'day', 'dog', 'doll', 'door', 'duck', 'egg', 'eye',
  ],
  // Level 6
  [
    'farm', 'farmer', 'father', 'feet', 'fire', 'fish', 'floor', 'flower', 'game', 'garden',
    'girl', 'grass', 'ground', 'hand', 'head', 'hill', 'home', 'horse', 'house', 'favourite',
    'leg', 'letter', 'man', 'men', 'milk', 'money', 'morning', 'mother', 'name', 'nest',
    'night', 'paper', 'party', 'picture', 'pig', 'rabbit', 'rain', 'ring', 'robin', 'school',
    'seed', 'sheep', 'shoe', 'sister', 'snow', 'song', 'squirrel', 'stick', 'street', 'sun',
  ],
  // Level 7
  [
    'table', 'thing', 'time', 'top', 'toy', 'tree', 'watch', 'water', 'way', 'wind',
    'window', 'wood', 'called', 'each', 'more', 'number', 'going', 'other', 'part', 'people',
    'than', 'words', 'air', 'also', 'Australia', 'animal', 'another', 'answer', 'change', 'different',
    'end', 'even', 'follow', 'form', 'great', 'land', 'large', 'learn', 'line', 'means',
    'most', 'move', 'need', 'page', 'place', 'point', 'same', 'sentence', 'set', 'should',
  ],
  // Level 8
  [
    'sound', 'spell', 'still', 'study', 'such', 'things', 'through', 'turn', 'world', 'years',
    'above', 'add', 'almost', 'along', 'began', 'begin', 'being', 'below', 'between', 'book',
    'city', 'close', 'country', 'earth', 'enough', 'example', 'eyes', 'face', 'family', 'few',
    'food', 'group', 'hard', 'hear', 'high', 'idea', 'important', 'it\'s', 'last', 'late',
    'leave', 'left', 'life', 'list', 'might', 'mile', 'miss', 'mountains', 'near', 'next',
  ],
  // Level 9
  [
    'often', 'plant', 'real', 'river', 'sea', 'second', 'seem', 'side', 'something', 'sometimes',
    'state', 'story', 'talk', 'thought', 'took', 'until', 'while', 'without', 'young', 'across',
    'against', 'area', 'become', 'birds', 'body', 'certain', 'colour', 'complete', 'covered', 'cried',
    'didn\'t', 'during', 'early', 'easy', 'ever', 'field', 'figure', 'friends', 'happened', 'heard',
    'himself', 'hours', 'however', 'hundred', 'I\'ll', 'king', 'knew', 'listen', 'low', 'map',
  ],
  // Level 10
  [
    'mark', 'measure', 'music', 'north', 'notice', 'order', 'passed', 'pattern', 'piece', 'plan',
    'problem', 'puppy', 'pulled', 'questions', 'reached', 'remember', 'rock', 'room', 'seen', 'several',
    'ship', 'short', 'since', 'slowly', 'south', 'space', 'stand', 'step', 'sure', 'told',
    'towards', 'town', 'travel', 'true', 'unit', 'usually', 'voice', 'whole', 'able', 'ago',
    'among', 'base', 'became', 'behind', 'brought', 'building', 'built', 'cannot', 'carefully', 'check',
  ],
  // Level 11
  [
    'circle', 'class', 'clear', 'common', 'contain', 'correct', 'course', 'dark', 'decided', 'deep',
    'dry', 'English', 'equal', 'explain', 'fact', 'feel', 'filled', 'finally', 'fine', 'force',
    'front', 'half', 'heat', 'heavy', 'inches', 'include', 'inside', 'island', 'known', 'language',
    'less', 'machine', 'material', 'minutes', 'note', 'nothing', 'grandpa', 'object', 'ocean', 'oh',
    'pair', 'person', 'plane', 'power', 'produce', 'quickly', 'rest', 'road', 'rule', 'scientists',
  ],
  // Level 12
  [
    'shape', 'shown', 'size', 'special', 'stars', 'stay', 'stood', 'strong', 'surface', 'sunny',
    'though', 'thousands', 'understand', 'vegemite', 'wait', 'week', 'wheels', 'yet', 'anything', 'arms',
    'beautiful', 'believe', 'beside', 'bill', 'can\'t', 'cause', 'lunch', 'centre', 'clothes', 'dance',
    'describe', 'dinner', 'difference', 'direction', 'discovered', 'distance', 'divided', 'drive', 'drop', 'edge',
    'eggs', 'energy', 'exercise', 'farmers', 'felt', 'finished', 'flowers', 'forest', 'general', 'gone',
  ],
  // Level 13
  [
    'happy', 'heart', 'held', 'instruments', 'interest', 'job', 'kept', 'lay', 'legs', 'length',
    'love', 'main', 'matter', 'meet', 'members', 'million', 'mind', 'months', 'moon', 'paint',
    'paragraph', 'past', 'perhaps', 'picked', 'present', 'probably', 'race', 'raised', 'ready', 'reason',
    'record', 'recess', 'rainbow', 'return', 'root', 'sat', 'sign', 'simple', 'site', 'sky',
    'soft', 'square', 'store', 'subject', 'suddenly', 'sum', 'summer', 'teacher', 'test', 'third',
  ],
  // Level 14
  [
    'train', 'wall', 'weather', 'west', 'whether', 'wide', 'wild', 'winter', 'written', 'act',
    'age', 'already', 'although', 'amount', 'angle', 'appear', 'beat', 'bottom', 'bright', 'broken',
    'build', 'care', 'case', 'century', 'copy', 'couldn\'t', 'count', 'cross', 'dictionary', 'dress',
    'either', 'everyone', 'everything', 'exactly', 'fairy', 'fingers', 'friend', 'free', 'gold', 'hair',
    'hole', 'hope', 'ice', 'instead', 'grandma', 'jumped', 'lake', 'laughed', 'lead', 'let\'s',
  ],
  // Level 15
  [
    'lot', 'melody', 'melon', 'method', 'middle', 'moment', 'nation', 'natural', 'outside', 'per',
    'phrase', 'poor', 'possible', 'playground', 'pushed', 'quiet', 'quite', 'remain', 'result', 'rolled',
    'sail', 'scale', 'beach', 'smiled', 'soil', 'solve', 'someone', 'son', 'speak', 'speed',
    'spring', 'stone', 'surprise', 'tall', 'temperature', 'themselves', 'tiny', 'trip', 'type', 'village',
    'within', 'wonder', 'alone', 'art', 'bad', 'bank', 'bit', 'break', 'burning', 'biscuit',
  ],
  // Level 16
  [
    'kindy', 'catch', 'caught', 'koala', 'child', 'choose', 'climbed', 'cloud', 'continued', 'control',
    'cool', 'cost', 'dessert', 'design', 'direct', 'drawing', 'ears', 'east', 'else', 'engine',
    'explore', 'excited', 'feeling', 'fell', 'flow', 'foot', 'glass', 'grew', 'history', 'human',
    'insect', 'information', 'itself', 'joined', 'key', 'lady', 'law', 'least', 'lost', 'maybe',
    'mouth', 'pay', 'pencil', 'practise', 'principal', 'received', 'report', 'rise', 'row', 'save',
  ],
  // Level 17
  [
    'seeds', 'sent', 'separate', 'serve', 'shouted', 'single', 'skin', 'sticker', 'straight', 'strange',
    'students', 'suppose', 'symbols', 'team', 'touch', 'trouble', 'uncle', 'visit', 'wear', 'whose',
    'woman', 'wrote', 'yard', 'you\'re', 'yourself', 'addition', 'belong', 'block', 'blow', 'board',
    'bones', 'branches', 'cattle', 'chief', 'compare', 'camp', 'cookie', 'cook', 'corner', 'crops',
    'crowd', 'current', 'doctor', 'dollar', 'eleven', 'elephant', 'enjoy', 'entered', 'except', 'exciting',
  ],
  // Level 18
  [
    'expect', 'famous', 'fit', 'flat', 'fruit', 'fun', 'guess', 'hat', 'hit', 'insects',
    'interesting', 'lie', 'lifted', 'loud', 'magic', 'meat', 'mine', 'modern', 'movement', 'necessary',
    'octopus', 'park', 'particular', 'planets', 'poem', 'pole', 'position', 'picnic', 'provide', 'rather',
    'rhythm', 'rich', 'safe', 'sand', 'science', 'sell', 'send', 'sense', 'sharp', 'shoulder',
    'sight', 'silent', 'spot', 'spread', 'stream', 'string', 'suggested', 'swim', 'terms', 'thick',
  ],
  // Level 19
  [
    'thin', 'thus', 'tied', 'tone', 'tube', 'value', 'wasn\'t', 'weight', 'wife', 'wings',
    'won\'t', 'action', 'actually', 'adventure', 'afternoon', 'agreed', 'ahead', 'allow', 'arrived', 'born',
    'bought', 'chance', 'chart', 'column', 'conditions', 'cows', 'create', 'deal', 'details', 'dolphin',
    'difficult', 'division', 'doesn\'t', 'effect', 'entire', 'especially', 'evening', 'experience', 'fair', 'fig',
    'forward', 'fresh', 'huge', 'isn\'t', 'led', 'level', 'located', 'march', 'match', 'northern',
  ],
  // Level 20
  [
    'nose', 'orange', 'opposite', 'plural', 'prepared', 'printed', 'radio', 'repeated', 'rope', 'rose',
    'score', 'seat', 'settled', 'shoes', 'shop', 'similar', 'smell', 'soccer', 'southern', 'stretched',
    'sunshine', 'sugar', 'tools', 'total', 'track', 'triangle', 'truck', 'underline', 'various', 'view',
    'we\'ll', 'western', 'win', 'women', 'workers', 'wouldn\'t', 'wrong', 'black', 'brown', 'kitty',
    'kangaroo', 'wombat', 'weekend', 'emu', 'cockatoo', 'kookaburra', 'magpie', 'holiday', 'grey', 'neighbour',
  ],
];

export const SIGHT_WORDS: readonly string[] = SIGHT_WORD_LEVELS.flat();

export function wordsForLevel(level: number): readonly string[] {
  const index = Math.min(LEVEL_COUNT, Math.max(1, Math.floor(level))) - 1;
  return SIGHT_WORD_LEVELS[index];
}

export function levelForWord(word: string): number {
  const key = word.toLowerCase();
  for (let i = 0; i < SIGHT_WORD_LEVELS.length; i += 1) {
    if (SIGHT_WORD_LEVELS[i].some((item) => item.toLowerCase() === key)) {
      return i + 1;
    }
  }
  return 1;
}

export function displayWord(word: string): string {
  return word;
}
