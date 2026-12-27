import { mount } from 'svelte';
import App from './App.svelte';
import { creaAudio } from './audio.js';
import { Macchina } from './macchina.svelte.js';

const audio = creaAudio();
mount(App, { target: document.body, props: { macchina: new Macchina(audio), audio } });
