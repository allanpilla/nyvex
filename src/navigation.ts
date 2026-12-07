import type { IconName } from './ds/icons/icons';

export type Screen = {
  id: string;
  path: string;
  label: string;
  icon: IconName;
  description: string;
  group: string | null;
  count?: string;
  /** Ações principais da tela, mostradas no cabeçalho. A primeira é a primária. */
  actions?: string[];
  /** Fora do menu e da busca (a rota continua funcionando). */
  hidden?: boolean;
};

export type NavGroup = {
  id: string;
  title: string;
  /** Ícone do grupo, usado no menu fechado (abre o submenu flutuante). */
  icon: IconName;
  /** Grupo começa aberto no accordeon? */
  defaultOpen: boolean;
  items: Screen[];
};

const s = (
  id: string,
  group: string,
  icon: IconName,
  defaultOpen: boolean,
  items: Omit<Screen, 'group'>[],
): NavGroup => ({ id, title: group, icon, defaultOpen, items: items.map((i) => ({ ...i, group })) });

/** Estrutura do menu do Operation Center. Cada item vira uma rota. */
export const NAV: NavGroup[] = [
  s('operacao', 'Operação', 'painel', true, [
    { id: 'painel', path: '/painel', label: 'Painel operacional', icon: 'painel', description: 'KPIs, mapa 3D com mapa de calor, ocorrências e alertas prioritários.' },
    { id: 'watch', actions: ['Nova lista'], path: '/listas-de-observacao', label: 'Listas de observação', icon: 'eye', description: 'Listas de pessoas e veículos acompanhados (watchlists).' },
    { id: 'faces', path: '/faces-ao-vivo', label: 'Faces ao vivo', icon: 'faces', description: 'Grade de faces capturadas em tempo real.' },
    { id: 'placas', path: '/placas-ao-vivo', label: 'Placas ao vivo', icon: 'car', description: 'Grade de placas lidas pelas câmeras LPR em tempo real.' },
    { id: 'alertas', actions: ['Triar em lote'], path: '/alertas', label: 'Fila de alertas', icon: 'alert', count: '3.772', description: 'Alertas de face, placa e vídeo aguardando triagem.' },
    { id: 'caracteristicas', path: '/caracteristicas', label: 'Características', icon: 'search', description: 'Busca de pessoas vistas pelas câmeras pela aparência (roupa, idade, acessórios).' },
    { id: 'matriz', path: '/matriz-de-relacionamento', label: 'Matriz de relacionamento', icon: 'grid', description: 'Quantas vezes pessoas e veículos sem cadastro foram vistos juntos no campus (antigas Rede de placas e Teia de relacionamento).' },
  ]),
  s('infra', 'Infraestrutura', 'camera', true, [
    { id: 'mural', actions: ['Novo layout'], path: '/mural-de-video', label: 'Mural de vídeo', icon: 'tv', description: 'Grade de câmeras ao vivo.' },
    { id: 'disp', actions: ['Adicionar dispositivo'], path: '/dispositivos', label: 'Dispositivos', icon: 'dev', description: 'Inventário e saúde dos equipamentos.' },
    { id: 'locais', actions: ['Novo local'], path: '/locais', label: 'Locais', icon: 'pin', description: 'Locais em lista ou árvore, com mapa.' },
  ]),
  s('admin', 'Administração', 'settings', false, [
    { id: 'users', actions: ['Novo usuário'], path: '/usuarios', label: 'Usuários e permissões', icon: 'shield', description: 'Quem acessa o sistema e o que cada papel pode fazer.' },
    { id: 'config', path: '/configuracoes', label: 'Configurações', icon: 'settings', description: 'Preferências do cliente nesta plataforma.' },
    { id: 'auditoria', path: '/auditoria', label: 'Logs do sistema', icon: 'audit', description: 'Registro de ações de usuários no sistema (antiga Auditoria).' },
  ]),
  s('identidade', 'Identidade', 'idcard', false, [
    { id: 'pessoas', actions: ['Buscar por foto'], path: '/pessoas', label: 'Pessoas', icon: 'people', description: 'Cadastro único de pessoas, com ficha de análise (movimentação, alertas, relações e acesso).' },
    { id: 'veic', actions: ['Cadastrar veículo'], path: '/veiculos', label: 'Veículos', icon: 'car', description: 'Cadastro único de veículos, com passagens pelas câmeras de placa e rota.' },
  ]),
  s('inteligencia', 'Inteligência', 'flash', false, [
    { id: 'analiticos', path: '/analiticos-por-camera', label: 'Analíticos por câmera', icon: 'sparkle', description: 'O que a IA analisa em cada câmera, com ações em massa.' },
  ]),
  s('bi', 'BI', 'chart', false, [
    { id: 'analises', path: '/analises', label: 'Análises', icon: 'chart', description: 'Indicadores e análises de eventos (Analytics).' },
  ]),
];

/**
 * Telas fora do menu, mas mantidas no código para poder voltar (rota continua existindo, sem link no menu nem na busca).
 * Engines saiu do menu de Administração na revisão de 03/12/2026.
 */
export const HIDDEN: Screen[] = [
  { id: 'engines', path: '/engines', label: 'Engines', icon: 'stack', group: 'Administração', hidden: true, description: 'Saúde dos serviços especialistas (face, placas, vídeo e rotas), sondada agora.' },
  { id: 'perfil', path: '/perfil', label: 'Meu perfil', icon: 'idcard', group: null, hidden: true, description: 'Seus dados, senha, sessões, notificações e o que seu papel permite.' },
];

export const SCREENS: Screen[] = [...NAV.flatMap((g) => g.items), ...HIDDEN];
export const HOME_PATH = '/painel';
export const CLIENT_NAME = 'UniBrasil';
export const findScreen = (pathname: string) => SCREENS.find((x) => x.path === pathname);
