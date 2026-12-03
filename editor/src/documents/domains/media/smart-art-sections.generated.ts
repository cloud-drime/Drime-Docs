import {message, type MessageDescriptor} from '../../../i18n';

export const SMART_ART_SECTIONS: {section: string; caption: MessageDescriptor}[] = [
  {section: "List", caption: message("List")},
  {section: "Process", caption: message("Process")},
  {section: "Cycle", caption: message("Cycle")},
  {section: "Hierarchy", caption: message("Hierarchy")},
  {section: "Relationship", caption: message("Relationship")},
  {section: "Matrix", caption: message("Matrix")},
  {section: "Pyramid", caption: message("Pyramid")},
  {section: "Picture", caption: message("Picture")},
  {section: "OfficeCom", caption: message("Other")},
];
