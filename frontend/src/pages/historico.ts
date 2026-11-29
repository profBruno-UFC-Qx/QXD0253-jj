import '../styles/global.css';
import '../styles/components/tabela.css';
import '../styles/pages/historico.css';
import { renderNavbar } from '../components/navbar';
import { setupHistorico } from '../ts-aplicacao/ts-consulta/listarConsultas';

renderNavbar();
setupHistorico();
