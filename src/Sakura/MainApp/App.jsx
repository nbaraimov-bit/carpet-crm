import ArchivePage from "../Pages/Archive/ArchivePage"
import HomePage from "../Pages/Home/HomeMain/HomePage"
import WasherPanel from "../Panels/Washer/WasherPanel"
import PackingPanel from "../Panels/Packing/PackingPanel"
import DriverPanel from "../Panels/Driver/DriverPanel"
import OperatorPanel from "../Panels/Operator/OperatorPanel"
import AdminPanel from "../../components/AdminPanel"
import EgaPanel from "../../components/EgaPanel";
import TeamsPanel from "../Pages/Teams/TeamsPanel";
import Games from "../Pages/Games/Games";
import BlockPuzzle from "../Games/BlockPuzzle/BlockPuzzle";
import BubbleShooter from "../Games/BubbleShooter/BubbleShooter";
import NeonGalaxy from "../Games/NeonGalaxy/NeonGalaxy";
import BottomNavigation from "../BottomNavigation/BottomNavigation";
import StatsPage from "../Pages/Stats/StatsPage";
import ProfilPage from "../Pages/Profil/ProfilPage";
import { updateExpenseFund } from "../Pages/Stats/expenseUtils";
import { getFunctions, httpsCallable } from "firebase/functions";

import logo from "../Pages/Home/Assets/logo.png";
import carpet from "../Pages/Home/Assets/carpet.png";
import operatorIcon from "../Pages/Home/Assets/operatorIcon.png";
import driverIcon from "../Pages/Home/Assets/driverIcon.png";
import washerIcon from "../Pages/Home/Assets/washerIcon.png";
import packingIcon from "../Pages/Home/Assets/packingIcon.png";
import adminIcon from "../Pages/Home/Assets/adminIcon.png";
import egaIcon from "../Pages/Home/Assets/egaIcon.png";
import jamiIcon from "../Pages/Home/Assets/jamiIcon.png";
import yangiIcon from "../Pages/Home/Assets/yangiIcon.png";
import olindiIcon from "../Pages/Home/Assets/olindiIcon.png";
import yuvildiIcon from "../Pages/Home/Assets/yuvildiIcon.png";
import tayyorIcon from "../Pages/Home/Assets/tayyorIcon.png";

import "./App.css";
import { useState, useEffect } from "react"
import { app, db } from "../../firebase";
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  getDoc,
  setDoc,
} from "firebase/firestore";

const functions = getFunctions(app);
const submitWorkerRequest = httpsCallable(functions, "submitWorkerRequest");
const verifyWorkerPassword = httpsCallable(functions, "verifyWorkerPassword");
const changeWorkerPassword = httpsCallable(functions, "changeWorkerPassword");
const initializeLegacyWorkerPassword = httpsCallable(functions, "initializeLegacyWorkerPassword");

function App() {
  const [orders, setOrders] = useState([])
  const [role, setRole] = useState("")
  const [displayRole, setDisplayRole] = useState("")
  const [roleTransition, setRoleTransition] = useState("")
  const [driverMode, setDriverMode] = useState("") 
  const [carpetCount, setCarpetCount] = useState("")
  const [kvm, setKvm] = useState("")
  const [blanketCount, setBlanketCount] = useState("")
  const [yakandozCount, setYakandozCount] = useState("")
  const [curtainCount, setCurtainCount] = useState("")
  const [curtainMeter, setCurtainMeter] = useState("")
  const [curtainPrice, setCurtainPrice] = useState("")
  const [other, setOther] = useState("")
  const [price, setPrice] = useState("")
  const [workerName, setWorkerName] = useState("")
  const [workerPhone, setWorkerPhone] = useState("")
  const [requestSent,setRequestSent,] = useState(false)
  const [loginPhone, setLoginPhone] = useState("")
  const [loginPassword, setLoginPassword] = useState("")
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginError, setLoginError] = useState("")
  const [legacySetupOpen, setLegacySetupOpen] = useState(false)
  const [legacyPassword, setLegacyPassword] = useState("")
  const [currentWorker,setCurrentWorker] = useState(null)
  const [mustChangePassword, setMustChangePassword] = useState(false)
  const [temporaryPassword, setTemporaryPassword] = useState("")
  const [washerPrices,setWasherPrices] = useState({})
  const [priceInputs,setPriceInputs] = useState({})
  const [driverPrices, setDriverPrices] = useState({})
  const [packingPrices, setPackingPrices] = useState({})
  const [driverComment, setDriverComment] = useState("")
  const [teams, setTeams] = useState([])
  const [teamEarnings, setTeamEarnings] = useState({})
  const [page, setPage] = useState("home");
  const [loading, setLoading] = useState({});
  const [assetsLoaded, setAssetsLoaded] = useState(false);
  


  const tg = window.Telegram?.WebApp
  const currentPhone = currentWorker?.phone;


  async function runAction(actionId, callback) {

    if (loading[actionId]) return;

    setLoading(prev => ({
      ...prev,
      [actionId]: true,
    }));

    try {  

      await callback();
      await new Promise(resolve => setTimeout(resolve, 300));

    } catch (err) {
 
      console.error(err);  
      alert("Xatolik yuz berdi!");

    } finally {

      setLoading(prev => ({
        ...prev,
        [actionId]: false,
      }));

    }
  }


  const changeRole = (nextRole) => {
    if (nextRole === role) return

    // Panelga kirish
    if (nextRole) {
      setDisplayRole(nextRole)
      setRoleTransition("role-enter")

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setRole(nextRole)
          setRoleTransition("role-enter-active")
        })
      })

      return
    }

    // Paneldan chiqish
    setRoleTransition("role-exit")

    setTimeout(() => {
      setRole("")
      setDisplayRole("")
      setRoleTransition("")
    }, 280)
  }


  function getTodayString() {
    const dateParts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Tashkent",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const datePart = (type) => dateParts.find((part) => part.type === type)?.value;
    return `${datePart("year")}-${datePart("month")}-${datePart("day")}`;
  }


  const sendWorkerRequest =
    async () => {
      if (!workerName.trim()) {
        alert("Ism kiriting")
        return
      }

      if (!workerPhone.trim()) {
        alert("Telefon kiriting")
        return
      }

      try {
        await submitWorkerRequest({
          name: workerName.trim(),
          phone: workerPhone.trim(),
          initData: tg?.initData || "",
        });
      } catch (error) {
        alert(error?.message || "Ro‘yxatdan o‘tish so‘rovini yuborib bo‘lmadi.");
        return;
      }

      setRequestSent(true)

      setWorkerName("")
      setWorkerPhone("")
  }

  const loginWorker = async () => {
    setLoginError("");
    if (!loginPhone.trim() || !loginPassword) {
      setLoginError("Telefon raqami va parolni kiriting.");
      return;
    }
    setLoginBusy(true);
    try {
      const response = await verifyWorkerPassword({ phone: loginPhone.trim(), password: loginPassword });
      const worker = response.data;
      setCurrentWorker(worker);
      setRole("");
      setMustChangePassword(worker.mustChangePassword === true);
      setTemporaryPassword(worker.mustChangePassword === true ? loginPassword : "");
      setLoginPassword("");
    } catch (error) {
      setLoginError(error?.code === "functions/resource-exhausted"
        ? "Ko‘p urinish bo‘ldi. 15 daqiqadan keyin qayta urinib ko‘ring."
        : "Telefon raqami yoki parol noto‘g‘ri.");
    } finally {
      setLoginBusy(false);
    }
  }

  const logout = () => {
    setCurrentWorker(null) 
    setRole("")
    setMustChangePassword(false)
    setTemporaryPassword("")
    localStorage.removeItem("worker")
  }

  const saveWorkerPassword = async (currentPassword, newPassword) => {
    const response = await changeWorkerPassword({
      phone: currentWorker?.phone,
      currentPassword: currentPassword || temporaryPassword,
      newPassword,
    });
    if (!response.data?.ok) throw new Error("Parolni yangilab bo‘lmadi.");
    setMustChangePassword(false);
    setTemporaryPassword("");
    setCurrentWorker((worker) => worker ? { ...worker, mustChangePassword: false } : worker);
  };

  const initializeLegacyPassword = async () => {
    setLoginError("");
    if (legacyPassword.length < 8) {
      setLoginError("Parol kamida 8 ta belgidan iborat bo‘lsin.");
      return;
    }
    try {
      const response = await initializeLegacyWorkerPassword({
        phone: loginPhone.trim(),
        newPassword: legacyPassword,
        initData: tg?.initData || "",
      });
      setCurrentWorker(response.data);
      setLegacySetupOpen(false);
      setLegacyPassword("");
      setLoginPassword("");
    } catch {
      setLoginError("Eski profilni Telegram orqali tasdiqlab bo‘lmadi.");
    }
  };

  const driverTeam = teams.find(
    (team) =>
      team.type === "driver" &&
      team.members?.[currentPhone]?.working === true
  );

  const washerTeam = teams.find(
    (team) =>
      team.type === "washer" &&
      team.members?.[currentPhone]?.working === true
  );

  const packingTeam = teams.find(
    (team) =>
      team.type === "packing" &&
      team.members?.[currentPhone]?.working === true
  );

  const addWorkerEarnings = async ({
    dateId,
    members,
    service,
    teamId,
    teamName,
    teamType,
    stage = null,
  }) => {

    const earningsRef = doc(
      db,
      "workerEarnings",
      dateId
    );

    const earningsSnap = await getDoc(earningsRef);

    let earningsData = {};

    if (earningsSnap.exists()) {
      earningsData = earningsSnap.data();
    }

    let teamSalary = 0;

    let activeMembers = members.filter(
      (m) => m.working
    );

    for (const member of members) {

      let earned = 0;

      if (teamType === "washer") {

        if (!member.working) continue;

        earned = Number(member[service.rateKey || service.key] || 0) * Number(service.quantity || 0);

      }

      else if (teamType === "driver") {

        if (!member.working) continue;

        const total = Number(service.amount || 0) * Number(service.quantity || 0);

        const activeLeaders = activeMembers.filter((activeMember) => activeMember.rank === "leader").length;
        const activeNonLeaders = activeMembers.filter((activeMember) => activeMember.rank !== "leader").length;

        if (activeMembers.length === 1) {
          earned = total;
        } else if (activeLeaders === 1 && activeNonLeaders > 0) {
          earned = member.rank === "leader"
            ? total * 0.55
            : (total * 0.45) / activeNonLeaders;
        } else {
          earned = total / activeMembers.length;
        } 

      }

      else if (teamType === "packing") {

        if (!member.working) continue;

        if (activeMembers.length === 0) continue;

        const total = Number(service.amount || 0) * Number(service.quantity || 0);

        earned = total / activeMembers.length;

       }

      teamSalary += earned;

      if (earned <= 0 || !member.phone) continue;

      const salaryField = teamType === "washer"
        ? "washerSalary"
        : teamType === "packing" ? "packingsalary" : "driverSalary";
      const oldWorker = earningsData[member.phone] || { name: member.name };

      earningsData[member.phone] = {
        ...oldWorker,
        name: member.name,
        [salaryField]: Number(oldWorker[salaryField] || 0) + earned,
      };

    }

    if (teamSalary <= 0) return;

    await setDoc(
      earningsRef, 
      earningsData 
    );

    const teamRef = doc(
      db,
      "teamEarnings",
      dateId
    );

    const teamSnap = await getDoc(teamRef);

    let teamData = {};

    if (teamSnap.exists()) {
      teamData = teamSnap.data();
    }

    const oldTeam = teamData[teamId] || {};
    const nextTeam = {
      ...oldTeam,
      type: teamType,
      teamName,
      salary: Number(oldTeam.salary || 0) + teamSalary,
      totalSalary: Number(oldTeam.totalSalary ?? oldTeam.salary ?? 0) + teamSalary,
    };

    if (teamType === "washer" || teamType === "packing") {
      const productStatFields = [
        "carpetCount", "carpetSalary", "carpetKvm",
        "blanket1xCount", "blanket1xSalary", "blanket2xCount", "blanket2xSalary",
        "matrasCount", "matrasSalary", "blanketCount", "blanketSalary",
        "yakandozMCount", "yakandozMSalary", "yakandozSCount", "yakandozSSalary",
        "yakandozLCount", "yakandozLSalary", "yakandozCount", "yakandozSalary",
        "curtainMeter", "curtainSalary",
      ];
      for (const field of productStatFields) {
        if (Number(nextTeam[field]) === 0) delete nextTeam[field];
      }

      const earningKey = service.earningKey || (
        service.key === "blanket" ? "blanket1x"
          : service.key === "yakandoz" ? "yakandozM"
            : service.key
      );
      const productFields = {
        carpet: { count: "carpetCount", salary: "carpetSalary", oldCount: "carpetKvm", oldSalary: "carpetSalary" },
        blanket1x: { count: "blanket1xCount", salary: "blanket1xSalary", oldCount: "blanketCount", oldSalary: "blanketSalary" },
        blanket2x: { count: "blanket2xCount", salary: "blanket2xSalary", oldCount: "blanketCount", oldSalary: "blanketSalary" },
        matras: { count: "matrasCount", salary: "matrasSalary", oldCount: "blanketCount", oldSalary: "blanketSalary" },
        yakandozM: { count: "yakandozMCount", salary: "yakandozMSalary", oldCount: "yakandozCount", oldSalary: "yakandozSalary" },
        yakandozS: { count: "yakandozSCount", salary: "yakandozSSalary", oldCount: "yakandozCount", oldSalary: "yakandozSalary" },
        yakandozL: { count: "yakandozLCount", salary: "yakandozLSalary", oldCount: "yakandozCount", oldSalary: "yakandozSalary" },
        curtain: { count: "curtainMeter", salary: "curtainSalary", oldCount: "curtainMeter", oldSalary: "curtainSalary" },
      };
      const fields = productFields[earningKey];
      const quantity = Number(service.quantity || 0);

      if (fields && quantity > 0 && teamSalary > 0) {
        nextTeam[fields.count] = Number(oldTeam[fields.count] || 0) + quantity;
        nextTeam[fields.salary] = Number(oldTeam[fields.salary] || 0) + teamSalary;
        if (fields.oldCount !== fields.count) {
          nextTeam[fields.oldCount] = Number(oldTeam[fields.oldCount] || 0) + quantity;
        }
        if (fields.oldSalary !== fields.salary) {
          nextTeam[fields.oldSalary] = Number(oldTeam[fields.oldSalary] || 0) + teamSalary;
        }
      }
    } else if (teamType === "driver") {
      const legacyFields = {
        carpet: ["carpetKvm", "carpetSalary"],
        blanket: ["blanketCount", "blanketSalary"],
        yakandoz: ["yakandozCount", "yakandozSalary"],
        curtain: ["curtainMeter", "curtainSalary"],
      };
      const fields = legacyFields[service.key];
      const quantity = Number(service.quantity || 0);
      if (fields && quantity > 0 && teamSalary > 0) {
        const countField = stage ? `${stage}${fields[0][0].toUpperCase()}${fields[0].slice(1)}` : fields[0];
        const salaryField = stage ? `${stage}${fields[1][0].toUpperCase()}${fields[1].slice(1)}` : fields[1];
        nextTeam[countField] = Number(oldTeam[countField] || 0) + quantity;
        nextTeam[salaryField] = Number(oldTeam[salaryField] || 0) + teamSalary;
      }
      if (stage === "pickup") {
        nextTeam.totalPickupSalary = Number(oldTeam.totalPickupSalary || 0) + teamSalary;
        nextTeam.pickupSalary = Number(oldTeam.pickupSalary || 0) + teamSalary;
      }
      if (stage === "delivery") {
        nextTeam.totalDeliverySalary = Number(oldTeam.totalDeliverySalary || 0) + teamSalary;
        nextTeam.deliverySalary = Number(oldTeam.deliverySalary || 0) + teamSalary;
      }
    }

    teamData[teamId] = nextTeam;
    await setDoc(teamRef, teamData);

  };


  {/* ===== use effectlar ===== */}
  useEffect(() => {
    const images = [
      logo,
      carpet,
      operatorIcon,
      driverIcon,
      washerIcon,
      packingIcon,
      adminIcon,
      egaIcon,
      jamiIcon,
      yangiIcon,
      olindiIcon,
      yuvildiIcon,
      tayyorIcon,
    ];

    const promises = images.map((src) => {
      return new Promise((resolve) => {
        const img = new Image();
    
        img.onload = resolve;
        img.onerror = resolve;

        img.src = src;
      });
    });

    Promise.all(promises).then(() => {
      setAssetsLoaded(true);
    });
  }, []);


  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "orders"),
      (snapshot) => {
        const data = snapshot.docs.map((document) => ({
          id: document.id,
          ...document.data(),
          firebaseId: document.id,
        }))

        setOrders(
          data.sort(
            (a, b) =>b.createdAt - a.createdAt
          )
        );

      }
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => {

    const today = getTodayString();

    const unsubscribe = onSnapshot(

      doc(db, "teamEarnings", today),

      (snap) => {
        setTeamEarnings(snap.data() || {});
      }

    );

    return () => unsubscribe();

  }, []);


  useEffect(() => {

    const getPrices = async () => {

      const docRef = doc(db, "settings", "washerPrices")  
      const snap = await getDoc(docRef)
 
      if (snap.exists()) {
        setWasherPrices(snap.data())
        setPriceInputs(snap.data())
      }
    }

    getPrices()

  }, [])

  useEffect(() => {

    const unsubscribe = onSnapshot(
      doc(
        db,
        "settings",
        "driverPrices"
      ),

      (snapshot) => {setDriverPrices(snapshot.data() || {})}
    )

    return () => unsubscribe()

  }, [])

  useEffect(() => {

    const unsubscribe = onSnapshot(
      doc(
        db,
        "settings",
        "packingPrices"
      ),

      (snapshot) => {setPackingPrices(snapshot.data() || {})}

    )

    return () => unsubscribe()

  }, [])

  useEffect(() => {
    return onSnapshot(
      collection(db, "teams"),
      (snapshot) => {
        setTeams(
          snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
          }))
        )
      }
    )
  }, [])


  function calculateTotalSalary(
    order,
    washerPrices,
    driverPrices,
    packingPrices
  ) {
    let total = 0;

    total += (
      Number(washerPrices.carpet || 0) +
      Number(driverPrices.pickupCarpet || 0) +
      Number(driverPrices.deliveryCarpet || 0) +
      Number(packingPrices.carpet || 0)
    ) * Number(order.kvm || 0);

    total += (
      Number(washerPrices.blanket || 0) +
      Number(driverPrices.pickupBlanket || 0) +
      Number(driverPrices.deliveryBlanket || 0) +
      Number(packingPrices.blanket || 0)
    ) * Number(order.blanketCount || 0);

    total += (
      Number(washerPrices.yakandoz || 0) +
      Number(driverPrices.pickupYakandoz || 0) +
      Number(driverPrices.deliveryYakandoz || 0) +
      Number(packingPrices.yakandoz || 0)
    ) * Number(order.yakandozCount || 0);

    total += (
      Number(washerPrices.curtain || 0) +
      Number(driverPrices.pickupCurtain || 0) +
      Number(driverPrices.deliveryCurtain || 0) +
      Number(packingPrices.curtain || 0)
    ) * Number(order.curtainMeter || 0);

    return total;
  }

  {/* ===== update status ===== */}
  const updateStatus = async (id, status) => {

    const orderRef =
    doc(
      db,
      "orders",
      id
    )

    const orderSnap = await getDoc(orderRef);

    if (!orderSnap.exists()) return;

    const order = orderSnap.data();

    const updates = {
      status: status,
    } 

    if (status === "Yetkazilmoqda") {
      updates.deliveryDriverTeamId = driverTeam?.id;
      updates.deliveryDriverTeamName = driverTeam?.teamName;
    }

    if (status === "Yetkazildi") { 

      const order = orders.find((o) => o.firebaseId === id)

      const deliveryTeam = teams.find(
        (team) => team.id === order.deliveryDriverTeamId
      );

      const dateId = getTodayString()

      if (deliveryTeam) {

        const members = Object.values(deliveryTeam.members);

        const driverServices = [
          {
            key: "carpet",
            amount: Number(driverPrices.deliveryCarpet || 0),
            quantity: Number(order.kvm || 0),
          },
          {
            key: "blanket",
            amount: Number(driverPrices.deliveryBlanket || 0),
            quantity: Number(order.blanketCount || 0),
          },
          {
            key: "yakandoz",
            amount: Number(driverPrices.deliveryYakandoz || 0),
            quantity: Number(order.yakandozCount || 0),
          },
          {
            key: "curtain",
            amount: Number(driverPrices.deliveryCurtain || 0),
            quantity: Number(order.curtainMeter || 0),
          },
        ];

        for (const service of driverServices) {
          if (service.quantity <= 0) continue;

          await addWorkerEarnings({
            dateId,
            members,
            service,
            teamId: deliveryTeam.id,
            teamName: deliveryTeam.teamName,
            teamType: "driver",
            stage: "delivery",
          });
        }
      }

      const totalSalary = calculateTotalSalary(
        order,
        washerPrices,
        driverPrices,
        packingPrices
      );

      await setDoc(
        doc(
          db, "archives", order.id
        ),{
          ...order,
          status: "Yetkazildi",
          archivedAt: serverTimestamp(),
          archiveDate: dateId,
          totalSalary,
        }
      );

      await updateExpenseFund(order);

      await deleteDoc(orderRef);

      return
    }

    if (status === "Tayyor") {

      const packingTeam = teams.find(
        (team) =>
        team.type === "packing" &&
        currentWorker &&
        team.members?.[currentPhone]
      );

      if (packingTeam) {
        updates.packingTeamId = packingTeam.id;
        updates.packingTeamName = packingTeam.teamName;
      }

      const dateId = getTodayString();

      if (packingTeam) {

        const members = Object.values(packingTeam.members);

        const hasBlanketSizes = [order.blanket1x, order.blanket2x, order.matras]
          .some((value) => value !== undefined && value !== null && value !== "");
        const hasYakandozSizes = [order.yakandozM, order.yakandozS, order.yakandozL]
          .some((value) => value !== undefined && value !== null && value !== "");
        const packingServices = [
          { key: "carpet", earningKey: "carpet", amount: 300, quantity: Number(order.kvm || 0) },
          { key: "blanket", earningKey: "blanket1x", amount: 800, quantity: hasBlanketSizes ? Number(order.blanket1x || 0) : Number(order.blanketCount || 0) },
          { key: "blanket", earningKey: "blanket2x", amount: 1000, quantity: Number(order.blanket2x || 0) },
          { key: "blanket", earningKey: "matras", amount: 2000, quantity: Number(order.matras || 0) },
          { key: "yakandoz", earningKey: "yakandozM", amount: 500, quantity: hasYakandozSizes ? Number(order.yakandozM || 0) : Number(order.yakandozCount || 0) },
          { key: "yakandoz", earningKey: "yakandozS", amount: 1000, quantity: Number(order.yakandozS || 0) },
          { key: "yakandoz", earningKey: "yakandozL", amount: 1500, quantity: Number(order.yakandozL || 0) },
          {
            key: "curtain",
            amount: Number(packingPrices.curtain || 0),
            quantity: Number(order.curtainMeter || 0),
          },
        ];

        for (const service of packingServices) {
          if (service.quantity <= 0) continue;
 
          await addWorkerEarnings({
            dateId,
            members,
            service,
            teamId: packingTeam.id,
            teamName: packingTeam.teamName,
            teamType: "packing",
          });
        }
      }

    }

    if (status === "Olindi") {

      const pickupTeam = teams.find(
        (team) => team.id === order.pickupDriverTeamId
      );

      const dateId = getTodayString();

      if (pickupTeam) {

        const members = Object.values(pickupTeam.members);

        const driverServices = [
          {
            key: "carpet",
            amount: Number(driverPrices.pickupCarpet || 0),
            quantity: Number(order.kvm || 0),
          },
          {  
            key: "blanket",
            amount: Number(driverPrices.pickupBlanket || 0),
            quantity: Number(order.blanketCount || 0),
          },
          {
            key: "yakandoz",
            amount: Number(driverPrices.pickupYakandoz || 0),
            quantity: Number(order.yakandozCount || 0),
          },
          {
            key: "curtain",
            amount: Number(driverPrices.pickupCurtain || 0),
            quantity: Number(order.curtainMeter || 0),
          },
        ];

        for (const service of driverServices) {
          if (service.quantity <= 0) continue;

          await addWorkerEarnings({
            dateId,
            members,
            service,
            teamId: pickupTeam.id,
            teamName: pickupTeam.teamName,
            teamType: "driver",
            stage: "pickup"
          });
        }
      }

    }

    if (status === "Olinmoqda" ) {
      updates.pickupDriverTeamId = driverTeam?.id;
      updates.pickupDriverTeamName = driverTeam?.teamName;
    }
 
    await updateDoc(
      orderRef,
      updates
    )
  }


  {/* ===== save detail ===== */}
  const saveDetails = async (id) => {
    const orderRef = doc(db, "orders", id)

    await updateDoc(orderRef, {
      carpetCount,
      kvm,
      blanketCount,
      yakandozCount,
      curtainCount,
      curtainMeter,
      curtainPrice,
      other,
      driverComment,
      price,
      carpetStatus: carpetCount
        ? "Olindi"
        : "",
   
      blanketStatus: blanketCount
        ? "Olindi"
        : "",

      yakandozStatus: yakandozCount || other
        ? "Olindi"
        : "",

      curtainStatus: curtainMeter
        ? "Olindi"
        : "",
    })

  }

  
  if (mustChangePassword && currentWorker) {
    return (
      <div className="password-first-login">
        <h1>Yangi parol o‘rnating</h1>
        <p>Bu vaqtinchalik parol. Davom etish uchun uni almashtiring.</p>
        <form onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const nextPassword = String(form.get("newPassword") || "");
          const confirmPassword = String(form.get("confirmPassword") || "");
          if (nextPassword.length < 8) return setLoginError("Yangi parol kamida 8 ta belgidan iborat bo‘lsin.");
          if (nextPassword !== confirmPassword) return setLoginError("Yangi parollar mos kelmadi.");
          try {
            await saveWorkerPassword(temporaryPassword, nextPassword);
            setLoginError("");
          } catch {
            setLoginError("Parolni yangilab bo‘lmadi. Qayta urinib ko‘ring.");
          }
        }}>
          <input name="newPassword" type="password" placeholder="Yangi parol" autoComplete="new-password" required />
          <input name="confirmPassword" type="password" placeholder="Yangi parolni takrorlang" autoComplete="new-password" required />
          {loginError && <p role="alert">{loginError}</p>}
          <button type="submit">Parolni saqlash</button>
          <button type="button" onClick={logout}>Chiqish</button>
        </form>
      </div>
    );
  }

  {/* ===== kirish ===== */}
  if (!currentWorker && !requestSent ) {
    return (
      <div style={{ padding: 20 }}>
        <h1>Kirish</h1>  

        <input
          placeholder="Telefon"
          value={loginPhone}
          onChange={(e) =>
            setLoginPhone(
              e.target.value
            )
          }
        /> 
 
        <br /><br />

        <input
          placeholder="Parol"
          type="password"
          autoComplete="current-password"
          value={loginPassword}
          onChange={(e) => setLoginPassword(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") loginWorker(); }}
        />

        {loginError && <p role="alert">{loginError}</p>}
        <br /><br />

        <button
          onClick={loginWorker}
          disabled={loginBusy}
        >
          {loginBusy ? "Tekshirilmoqda…" : "Kirish"}
        </button> 
 
        <br /><br />

        <button
          onClick={() =>
            setRequestSent("register")
          }
        >
          Ro'yxatdan o'tish
        </button>
        <br /><br />
        <button type="button" onClick={() => { setLegacySetupOpen((open) => !open); setLoginError(""); }}>
          Eski profil uchun parol o‘rnatish
        </button>
        {legacySetupOpen && (
          <div style={{ marginTop: 12 }}>
            <p>Bu amal Sakura Telegram Mini App ichida ochilganda ishlaydi.</p>
            <input type="password" placeholder="Yangi parol (kamida 8 belgi)" value={legacyPassword} onChange={(event) => setLegacyPassword(event.target.value)} autoComplete="new-password" />
            <button type="button" onClick={initializeLegacyPassword}>Parol o‘rnatish</button>
            {loginError && <p role="alert">{loginError}</p>}
          </div>
        )}
      </div>
    )
  }

  if (!currentWorker) {

    if (requestSent === true) {
      return (
        <div style={{ padding: 20 }}>
          <h1>
            Admin tasdiqlashini kuting
          </h1>
        </div>
      )
    }

    {/* ===== ro'yxatdan o'tish ===== */}
    return (
      <div style={{ padding: 20 }}>
      
        <h1>Ro'yxatdan o'tish</h1>

        <input
          placeholder="Ism"
          value={workerName}
          onChange={(e) =>
            setWorkerName(e.target.value)
          }
        />

        <br /><br />
   
        <input
          placeholder="Telefon"
          value={workerPhone}
          onChange={(e) =>
            setWorkerPhone(e.target.value)
          }
        />
 
        <br /><br />

        <button
          onClick={sendWorkerRequest}
        >
          Yuborish
        </button>
      </div>
    ) 
  }

  if (!assetsLoaded) {
    return (
      <div
        style={{
          height: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "flex-start",
          paddingTop: "38vh"
        }}
      >

        <h2>
          Yuklanmoqda...
        </h2>

      </div>
    )
  }


  return (

  <div 
    style={{ 
      marginBottom: 80,
      padding: 1,
    }}
  >

      {/* ===== rolelar ===== */}
    {!role && page === "home" && (

      <HomePage
        currentWorker={currentWorker}
        setRole={changeRole}
        washerTeam={washerTeam}
        driverTeam={driverTeam}
        packingTeam={packingTeam}
      />
   
    )}


    {page === "stats" && <StatsPage currentWorker={currentWorker} />}


    {/* ===== profil ===== */}
    {page === "profile" && (
      <ProfilPage currentWorker={currentWorker} onLogout={logout} onChangePassword={saveWorkerPassword} />
    )}


    <div
      className={`role-transition ${roleTransition}`}
    >
    {/* ===== operator panel ===== */}
    {page === "home" && displayRole === "operator" && (

      <OperatorPanel

        orders={orders}
        updateStatus={updateStatus}
        setRole={changeRole}
        role={role}
        loading={loading}
        runAction={runAction}

      />
      
    )}


    {/* ===== driver panel ===== */}
    {page === "home" && displayRole === "driver" && (
      <DriverPanel

        orders={orders}
        driverMode={driverMode}
        setDriverMode={setDriverMode}
        saveDetails={saveDetails}
        setRole={changeRole}
        carpetCount={carpetCount}
        setCarpetCount={setCarpetCount}
        kvm={kvm}
        setKvm={setKvm}
        blanketCount={blanketCount}
        setBlanketCount={setBlanketCount}
        yakandozCount={yakandozCount}
        setYakandozCount={setYakandozCount}
        curtainCount={curtainCount}
        setCurtainCount={setCurtainCount}
        curtainMeter={curtainMeter}
        setCurtainMeter={setCurtainMeter}
        curtainPrice={curtainPrice}
        setCurtainPrice={setCurtainPrice}
        other={other}
        setOther={setOther}
        price={price}
        setPrice={setPrice}
        driverComment={driverComment}
        setDriverComment={setDriverComment}
        currentWorker={currentWorker}
        driverTeam={driverTeam}
        loading={loading}
        runAction={runAction}
        calculateTotalSalary={calculateTotalSalary}
        washerPrices={washerPrices}
        driverPrices={driverPrices}
        packingPrices={packingPrices}
        updateExpenseFund={updateExpenseFund}

      />
    )}


    {/* ===== washer panel ===== */}
    {page === "home" && displayRole === "washer" && (
      <WasherPanel
        orders={orders}
        washerTeam={washerTeam}
        addWorkerEarnings={addWorkerEarnings}
        getTodayString={getTodayString}
        setRole={changeRole}
      />
    )}


    {/* ===== tayyorlovchi panel ===== */}
    {page === "home" && displayRole === "tayyorlovchi" && (
      <PackingPanel
        orders={orders}
        packingTeam={packingTeam}
        addWorkerEarnings={addWorkerEarnings}
        getTodayString={getTodayString}
        setRole={changeRole}
      />
    )}

    {/* ===== admin panel ===== */}
    {page === "home" && displayRole === "admin" && (
      <AdminPanel setRole={changeRole} />
    )}

    {/* ===== ega panel ===== */}
    {page === "home" && displayRole === "ega"  && (
    
      <EgaPanel
        setRole={changeRole}

        priceInputs={priceInputs}
        setPriceInputs={setPriceInputs}

        driverPrices={driverPrices}
        setDriverPrices={setDriverPrices}

        packingPrices={packingPrices}
        setPackingPrices={setPackingPrices}

      />  

    )}

    </div>

    {/* ===== teams panel ===== */}
    {page === "teams" && (
      <TeamsPanel
        teams={teams}
        currentWorker={currentWorker}
        setPage={setPage}
        teamEarnings={teamEarnings}
        driverPrices={driverPrices}
        packingPrices={packingPrices}

      />
    )}


    {page === "games" && <Games setPage={setPage} />}

    {page === "blockPuzzle" && (
      <BlockPuzzle onBack={() => setPage("games")} />
    )}
    {page === "bubbleShooter" && (
      <BubbleShooter onBack={() => setPage("games")} />
    )}
    {page === "neonGalaxy" && (
      <NeonGalaxy onBack={() => setPage("games")} />
    )}

    {page === "archive" && (
      <ArchivePage/>
    )}


    <BottomNavigation
      page={page === "blockPuzzle" || page === "neonGalaxy" ? "games" : page}
      setPage={setPage}
      currentWorker={currentWorker}
    />

  </div>
  )
}

export default App
