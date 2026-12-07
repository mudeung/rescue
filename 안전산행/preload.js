
"use strict";

const { contextBridge, ipcRenderer } = require("electron");

// =====================================
// 무등산 안전산행 관리시스템
// Windows Electron 연결 모듈
// =====================================

contextBridge.exposeInMainWorld("mudeungsanAPI", {

  // 프로그램 정보
  platform: process.platform,

  // ===================================
  // 참가자 데이터 관리
  // ===================================

  loadData: async () => {
    return await ipcRenderer.invoke("data:load");
  },

  saveData: async (data) => {
    return await ipcRenderer.invoke("data:save", data);
  },

  // ===================================
  // 엑셀 파일 연결
  // ===================================

  chooseExcel: async () => {
    return await ipcRenderer.invoke("excel:choose");
  },

  // 엑셀 가져오기
  readExcel: async () => {
    return await ipcRenderer.invoke("excel:read");
  },

  // 엑셀 저장
  writeExcel: async (bytes) => {
    return await ipcRenderer.invoke("excel:write", bytes);
  },

  // ===================================
  // JSON 데이터 백업
  // ===================================

  backupData: async (data) => {
    return await ipcRenderer.invoke("backup:save", data);
  },

  // ===================================
  // CSV 저장
  // ===================================

  saveCSV: async (csv) => {
    return await ipcRenderer.invoke("csv:save", csv);
  }

});
