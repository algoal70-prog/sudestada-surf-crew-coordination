import { useMemo } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useOperations } from "@/contexts/operations-context";

export function useVisibleData() {
  const { data, ...operations } = useOperations();
  const { profile } = useAuth();

  const visibleData = useMemo(() => {
    if (profile.role === "coordinacion") return data;
    if (profile.role === "equipo") {
      return {
        ...data, proposals: [], crew: [], assignments: [], movements: [], settlements: [], adjustments: [], commands: [],
        changeProposals: data.changeProposals.filter((item) => item.createdBy === profile.id),
      };
    }
    if (profile.role === "responsable") {
      const groups = data.groups.filter((group) => group.responsibleId === profile.id);
      const groupIds = groups.map((group) => group.id);
      const proposals = data.proposals.filter((proposal) => groupIds.includes(proposal.groupId));
      const orders = data.orders.filter((order) => order.groupId !== null && groupIds.includes(order.groupId));
      const orderIds = orders.map((order) => order.id);
      return {
        ...data,
        groups,
        proposals,
        orders,
        members: data.members.filter((member) => (member.orderId ? orderIds.includes(member.orderId) : proposals.some((proposal) => proposal.rootId === member.requestId))),
        inventory: [],
        reservations: [],
        crew: [],
        assignments: [],
        movements: [],
        damages: [],
        settlements: [],
        adjustments: [],
        commands: [],
        changeProposals: data.changeProposals.filter((item) => orderIds.includes(item.orderId)),
      };
    }
    const crew = data.crew.filter((member) => member.profileId === profile.id);
    const crewIds = crew.map((member) => member.id);
    const assignments = data.assignments.filter((assignment) => crewIds.includes(assignment.crewMemberId));
    const orderIds = assignments.map((assignment) => assignment.orderId);
    const orders = data.orders.filter((order) => orderIds.includes(order.id));
    const groupIds = orders.map((order) => order.groupId);
    return {
      ...data,
      groups: data.groups.filter((group) => groupIds.includes(group.id)),
      proposals: [],
      orders,
      members: data.members.filter((member) => member.orderId !== null && orderIds.includes(member.orderId)),
      inventory: [],
      reservations: [],
      crew,
      assignments,
      movements: data.movements.filter((movement) => movement.recipientId === profile.id),
      damages: [],
      settlements: data.settlements.filter((item) => crewIds.includes(item.crewMemberId)),
      adjustments: data.adjustments.filter((item) => crewIds.includes(item.crewMemberId)),
      commands: [],
      changeProposals: [],
    };
  }, [data, profile]);

  return { ...operations, data: visibleData, profile };
}
