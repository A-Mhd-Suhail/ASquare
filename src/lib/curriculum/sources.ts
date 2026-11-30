import type { Source } from './types';

/**
 * Frameworks this curriculum is organised around. Topic names and goals are
 * written for this app; they are not copies of textbook chapters, and they have
 * not been reviewed by NCERT, CBSE or any education board.
 */
export const SOURCES: Source[] = [
  { id: 'ncf-fs', title: 'National Curriculum Framework for the Foundational Stage (2022)', publisher: 'NCERT / Ministry of Education', url: 'https://ncert.nic.in/pdf/NCF_for_Foundational_Stage_20_October_2022.pdf' },
  { id: 'lo-fs', title: 'Learning Outcomes for the Foundational Stage', publisher: 'NCERT', url: 'https://ncert.nic.in/pdf/publication/otherpublications/Learning_Outcome_for_the_Foundational_Stage.pdf' },
  { id: 'ncf-se', title: 'National Curriculum Framework for School Education (2023)', publisher: 'NCERT / Ministry of Education', url: 'https://dsel.education.gov.in/sites/default/files/update/ncf_2023.pdf' },
  { id: 'lo-elementary', title: 'Learning Outcomes at the Elementary Stage', publisher: 'NCERT (adopted by CBSE, circular 05/2019)', url: 'https://www.cbseacademic.nic.in/web_material/Circulars/2019/05_Circular_2019.pdf' },
  { id: 'ncert-books', title: 'NCERT textbooks: Mridang, Joyful Mathematics, Santoor, Maths Mela, Our Wondrous World', publisher: 'NCERT', url: 'https://ncert.nic.in/textbook.php' },
];
