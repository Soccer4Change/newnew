import './vendor/taste/motion/motion.css';
import './vendor/taste/moments/picture-develops/moment.css';
import developPicture from './vendor/taste/moments/picture-develops/moment.js';
import * as motion from './vendor/taste/moments/lib.js';

const pitch = document.querySelector('[data-moment="picture-develops"]');
if (pitch) developPicture(pitch, { look: 'film' }, motion);
