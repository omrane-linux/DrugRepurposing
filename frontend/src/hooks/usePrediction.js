// usePrediction.js
// Encapsulates the "start task -> poll -> get result" pattern the roadmap's
// Celery-backed /predict endpoint requires. Pass the result's `subgraph`
// straight into react-force-graph's `graphData` prop.

import { useState, useCallback, useRef } from "react";
import axios from "./apiClient"; // your existing Axios instance with JWT interceptor

export function usePrediction() {
  const [status, setStatus] = useState("idle"); // idle | pending | done | error
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const pollRef = useRef(null);

  const predict = useCallback(async (drugId, diseaseId, explain = true) => {
    setStatus("pending");
    setError(null);
    setResult(null);

    try {
      const { data } = await axios.post("/predict", { drug_id: drugId, disease_id: diseaseId, explain });
      const taskId = data.task_id;

      pollRef.current = setInterval(async () => {
        const { data: taskData } = await axios.get(`/task/${taskId}`);
        if (taskData.status === "done") {
          clearInterval(pollRef.current);
          setResult(taskData.result);
          setStatus("done");
        }
        // still "pending" -> keep polling
      }, 1500);
    } catch (e) {
      setStatus("error");
      setError(e.response?.data?.detail || e.message);
    }
  }, []);

  return { predict, status, result, error };
}

/* Usage in a component:

const { predict, status, result } = usePrediction();

<button onClick={() => predict(drugId, diseaseId)}>Predict</button>
{status === "pending" && <Skeleton />}
{status === "done" && (
  <>
    <p>Score: {result.score.toFixed(4)}</p>
    <ForceGraph2D graphData={toGraphData(result.subgraph)} />
  </>
)}
*/
