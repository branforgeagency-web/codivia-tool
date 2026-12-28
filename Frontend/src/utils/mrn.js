// "MRN0000012" as it is; older charts' numbers get the word in front: "MRN I621894".
export const mrnLabel = (mrn) => (!mrn || /^MRN/i.test(mrn) ? mrn || '' : `MRN ${mrn}`);
